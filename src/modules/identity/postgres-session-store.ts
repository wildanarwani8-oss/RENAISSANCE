import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDatabase } from "@/db/client";

const KEY_VERSION = 1;
type Tokens = { accessToken: string; refreshToken: string };
type Transaction = Parameters<Parameters<ReturnType<typeof getDatabase>["transaction"]>[0]>[0];
type ContextRow = { user_id: string; provider_issuer: string; provider_subject: string };
export type NewApplicationSession = { userId: string; providerId: string; providerIssuer: string; providerSubject: string; providerSessionId?: string | null; tokens: Tokens };
export type ApplicationSession = { id: string; userId: string; providerId: string; providerIssuer: string; providerSubject: string; providerSessionId: string | null; generation: number; tokens: Tokens; expiresAt: Date; absoluteExpiresAt: Date };

function key(name: string): Buffer {
  const value = process.env[name];
  if (!value) throw new Error(name + "_MISSING");
  const bytes = Buffer.from(value, "base64url");
  if (bytes.length !== 32) throw new Error(name + "_INVALID");
  return bytes;
}
function digest(value: string, keyName = "SESSION_LOOKUP_PEPPER"): string {
  return createHmac("sha256", key(keyName)).update(value).digest("base64url");
}
async function setLocalContext(tx: Transaction, name: string, value: string): Promise<void> {
  await tx.execute(sql`SELECT set_config(${name}, ${value}, true)`);
}
/**
 * Establishes identity context inside one DB transaction. The initial lookup is
 * constrained by the keyed credential digest; all later reads/writes are scoped
 * by both the resolved internal user id and that same digest. SET LOCAL semantics
 * prevent context leaking to another request when the pool reuses a connection.
 */
async function withCredentialContext<T>(
  credential: string,
  action: (tx: Transaction, row: ContextRow) => Promise<T>,
): Promise<T | null> {
  if (!credential || credential.length > 128) return null;
  const credentialDigest = digest(credential);
  return getDatabase().transaction(async (tx) => {
    await setLocalContext(tx, "app.session_credential_digest", credentialDigest);
    const lookup = await tx.execute(sql`SELECT user_id,provider_issuer,provider_subject
      FROM identity_sessions WHERE credential_digest=${credentialDigest} LIMIT 1`);
    const row = (lookup as unknown as { rows?: ContextRow[] }).rows?.[0];
    if (!row) return null;
    await setLocalContext(tx, "app.user_id", String(row.user_id));
    await setLocalContext(tx, "app.identity_issuer", String(row.provider_issuer));
    await setLocalContext(tx, "app.identity_subject", String(row.provider_subject));
    return action(tx, row);
  });
}
function seal(tokens: Tokens) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key("SESSION_TOKEN_ENCRYPTION_KEY"), nonce);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(tokens), "utf8"), cipher.final()]);
  return { ciphertext: ciphertext.toString("base64url"), nonce: nonce.toString("base64url"), tag: cipher.getAuthTag().toString("base64url") };
}
function unseal(ciphertext: string, nonce: string, tag: string): Tokens {
  const decipher = createDecipheriv("aes-256-gcm", key("SESSION_TOKEN_ENCRYPTION_KEY"), Buffer.from(nonce, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  const value = JSON.parse(Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8")) as Partial<Tokens>;
  if (typeof value.accessToken !== "string" || typeof value.refreshToken !== "string") throw new Error("SESSION_TOKEN_PAYLOAD_INVALID");
  return { accessToken: value.accessToken, refreshToken: value.refreshToken };
}
export async function createApplicationSession(input: NewApplicationSession): Promise<{ credential: string; sessionId: string }> {
  const credential = randomBytes(32).toString("base64url");
  const credentialDigest = digest(credential);
  const encrypted = seal(input.tokens);
  const result = await getDatabase().transaction(async (tx) => {
    await setLocalContext(tx, "app.user_id", input.userId);
    await setLocalContext(tx, "app.identity_issuer", input.providerIssuer);
    await setLocalContext(tx, "app.identity_subject", input.providerSubject);
    await setLocalContext(tx, "app.session_credential_digest", credentialDigest);
    return tx.execute(sql`INSERT INTO identity_sessions
      (user_id,provider_id,provider_issuer,provider_subject,provider_session_id,credential_digest,
       refresh_token_digest,token_ciphertext,token_nonce,token_auth_tag,key_version,last_seen_at,expires_at,absolute_expires_at)
      SELECT u.id,${input.providerId},${input.providerIssuer},${input.providerSubject},${input.providerSessionId ?? null},
        ${credentialDigest},${digest(input.tokens.refreshToken,"SESSION_REFRESH_PEPPER")},${encrypted.ciphertext},${encrypted.nonce},${encrypted.tag},
        ${KEY_VERSION},now(),now()+interval '30 minutes',now()+interval '7 days'
      FROM users u WHERE u.id=${input.userId} AND u.status='active' RETURNING id`);
  });
  const row = (result as unknown as { rows?: Array<{id:string}> }).rows?.[0];
  if (!row) throw new Error("ACTIVE_INTERNAL_USER_REQUIRED");
  return { credential, sessionId: row.id };
}
export async function readApplicationSession(credential: string): Promise<ApplicationSession | null> {
  return withCredentialContext(credential, async (tx) => {
    const result = await tx.execute(sql`SELECT s.id,s.user_id,s.provider_id,s.provider_issuer,s.provider_subject,s.provider_session_id,
        s.generation,s.token_ciphertext,s.token_nonce,s.token_auth_tag,s.expires_at,s.absolute_expires_at
      FROM identity_sessions s JOIN users u ON u.id=s.user_id
      WHERE s.status='active' AND u.status='active' AND s.refresh_state='idle'
        AND s.last_seen_at>now()-interval '30 minutes' AND s.expires_at>now() AND s.absolute_expires_at>now()
      LIMIT 1`);
    const row = (result as unknown as {rows?:Array<Record<string,unknown>>}).rows?.[0];
    if (!row) return null;
    return { id:String(row.id),userId:String(row.user_id),providerId:String(row.provider_id),
      providerIssuer:String(row.provider_issuer),providerSubject:String(row.provider_subject),
      providerSessionId:row.provider_session_id == null ? null : String(row.provider_session_id),
      generation:Number(row.generation),
      tokens:unseal(String(row.token_ciphertext),String(row.token_nonce),String(row.token_auth_tag)),
      expiresAt:new Date(String(row.expires_at)),absoluteExpiresAt:new Date(String(row.absolute_expires_at)) };
  });
}
export async function touchApplicationSession(credential: string): Promise<boolean> {
  const result = await withCredentialContext(credential, async (tx) => {
    const updated = await tx.execute(sql`UPDATE identity_sessions s
      SET last_seen_at=GREATEST(s.last_seen_at,now()),
          expires_at=LEAST(now()+interval '30 minutes',s.absolute_expires_at),
          state_version=s.state_version+1
      FROM users u WHERE s.user_id=u.id AND u.status='active' AND s.status='active' AND s.refresh_state='idle'
        AND s.last_seen_at>now()-interval '30 minutes' AND s.expires_at>now() AND s.absolute_expires_at>now()
      RETURNING s.id`);
    return ((updated as unknown as {rows?:unknown[]}).rows?.length ?? 0) === 1;
  });
  return result === true;
}
export async function revokeApplicationSession(credential: string, reason = "user_logout"): Promise<boolean> {
  const result = await withCredentialContext(credential, async (tx) => {
    const updated = await tx.execute(sql`UPDATE identity_sessions
      SET status='revoked',revoked_at=now(),revoke_reason=${reason},refresh_state='idle',
        refresh_attempt_id=NULL,refresh_lease_until=NULL,state_version=state_version+1
      WHERE status='active' RETURNING id`);
    return ((updated as unknown as {rows?:unknown[]}).rows?.length ?? 0) === 1;
  });
  return result === true;
}

export async function resolveInternalUserId(issuer: string, subject: string): Promise<string | null> {
  const result = await getDatabase().transaction(async (tx) => {
    await setLocalContext(tx, "app.identity_issuer", issuer);
    await setLocalContext(tx, "app.identity_subject", subject);
    return tx.execute(sql`SELECT id FROM users WHERE identity_issuer=${issuer} AND identity_subject=${subject} AND status='active' LIMIT 1`);
  });
  const row=(result as unknown as {rows?:Array<{id:string}>}).rows?.[0];
  return row?.id ?? null;
}

export type RefreshClaim = { attemptId: string; generation: number; tokens: Tokens; providerId: string; providerIssuer: string; providerSubject: string; providerSessionId: string | null };
export async function claimApplicationSessionRefresh(credential: string): Promise<RefreshClaim | null> {
  const attemptId=randomUUID();
  const claim = await withCredentialContext(credential, async (tx) => {
    await tx.execute(sql`UPDATE identity_sessions SET refresh_state='uncertain',refresh_lease_until=NULL,state_version=state_version+1
      WHERE status='active' AND refresh_state='in_flight' AND refresh_lease_until<=now()`);
    const result=await tx.execute(sql`UPDATE identity_sessions s
      SET refresh_state='in_flight',refresh_attempt_id=${attemptId},
        refresh_lease_until=now()+interval '30 seconds',state_version=state_version+1
      FROM users u WHERE s.user_id=u.id AND u.status='active' AND s.status='active' AND s.refresh_state='idle'
        AND s.last_seen_at>now()-interval '30 minutes' AND s.expires_at>now() AND s.absolute_expires_at>now()
      RETURNING s.generation,s.provider_id,s.provider_issuer,s.provider_subject,s.provider_session_id,
        s.token_ciphertext,s.token_nonce,s.token_auth_tag`);
    const row=(result as unknown as {rows?:Array<Record<string,unknown>>}).rows?.[0];
    if(!row)return null;
    return {attemptId,generation:Number(row.generation),providerId:String(row.provider_id),
      providerIssuer:String(row.provider_issuer),providerSubject:String(row.provider_subject),
      providerSessionId:row.provider_session_id==null?null:String(row.provider_session_id),
      tokens:unseal(String(row.token_ciphertext),String(row.token_nonce),String(row.token_auth_tag))};
  });
  return claim;
}
export async function completeApplicationSessionRefresh(credential:string, claim:RefreshClaim, tokens:Tokens):Promise<boolean>{
  const encrypted=seal(tokens);
  const result=await withCredentialContext(credential, async (tx) => {
    const updated=await tx.execute(sql`UPDATE identity_sessions
      SET refresh_token_digest=${digest(tokens.refreshToken,"SESSION_REFRESH_PEPPER")},
        token_ciphertext=${encrypted.ciphertext},token_nonce=${encrypted.nonce},token_auth_tag=${encrypted.tag},
        generation=generation+1,refresh_state='idle',refresh_attempt_id=NULL,refresh_lease_until=NULL,
        state_version=state_version+1
      WHERE status='active' AND refresh_state='in_flight'
        AND refresh_attempt_id=${claim.attemptId} AND generation=${claim.generation}
      RETURNING id`);
    return ((updated as unknown as {rows?:unknown[]}).rows?.length??0)===1;
  });
  return result === true;
}
export async function markApplicationSessionRefreshUncertain(credential:string, attemptId:string):Promise<void>{
  await withCredentialContext(credential, async (tx) => {
    await tx.execute(sql`UPDATE identity_sessions SET refresh_state='uncertain',
      refresh_lease_until=NULL,state_version=state_version+1
      WHERE status='active' AND refresh_state='in_flight' AND refresh_attempt_id=${attemptId}`);
  });
}
