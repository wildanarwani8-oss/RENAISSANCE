import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomBytes, randomUUID, createHmac } from "node:crypto";
import pg from "pg";

const connectionString = process.env.DATABASE_URL;
test("D07 migration and PostgreSQL concurrency invariants", { skip: !connectionString }, async (t) => {
  const root = new pg.Pool({ connectionString, max: 2 });
  const schema = "d07_" + randomBytes(6).toString("hex");
  await root.query(`CREATE SCHEMA "${schema}"`);
  const pool = new pg.Pool({ connectionString, max: 10, options: `-c search_path=${schema},public` });
  const poolB = new pg.Pool({ connectionString, max: 10, options: `-c search_path=${schema},public` });
  t.after(async () => {
    await pool.end();
    await poolB.end();
    await root.query(`DROP SCHEMA "${schema}" CASCADE`);
    await root.end();
  });

  await pool.query(`CREATE TABLE users (
    id uuid PRIMARY KEY, identity_issuer varchar(500) NOT NULL,
    identity_subject varchar(500) NOT NULL, status varchar(24) NOT NULL DEFAULT 'active'
  )`);
  const migration = readFileSync(new URL("../../src/db/migrations/0004_identity_sessions.sql", import.meta.url), "utf8");
  await pool.query(migration);

  const relation = await pool.query("SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE oid='identity_sessions'::regclass");
  assert.equal(relation.rows[0].relrowsecurity, true);
  assert.equal(relation.rows[0].relforcerowsecurity, true);

  // Mirror the active LYCEUM users-table RLS posture, then apply the
  // RENAISSANCE-only runtime-role grants and policies in an isolated schema.
  await pool.query("ALTER TABLE users ENABLE ROW LEVEL SECURITY");
  await pool.query("ALTER TABLE users FORCE ROW LEVEL SECURITY");
  await pool.query("CREATE TABLE unrelated_private_data (id integer PRIMARY KEY)");
  const runtimeMigration = readFileSync(new URL("../../src/db/migrations/0005_renaissance_runtime_role.sql", import.meta.url), "utf8");
  await pool.query(runtimeMigration);

  const runtimeRole = await pool.query("SELECT rolcanlogin, rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls FROM pg_roles WHERE rolname='renaissance_runtime'");
  assert.deepEqual(runtimeRole.rows[0], {
    rolcanlogin: false, rolsuper: false, rolcreatedb: false,
    rolcreaterole: false, rolreplication: false, rolbypassrls: false
  });

  const userId = randomUUID();
  const otherUserId = randomUUID();
  const issuer = "https://issuer.example/auth/v1";
  await pool.query("INSERT INTO users(id,identity_issuer,identity_subject) VALUES($1,$2,$3),($4,$2,$5)",
    [userId,issuer,"provider-user-1",otherUserId,"provider-user-2"]);
  const rawCredential = randomBytes(32).toString("base64url");
  const rawOtherCredential = randomBytes(32).toString("base64url");
  const pepper = randomBytes(32);
  const credentialDigest = createHmac("sha256", pepper).update(rawCredential).digest("base64url");
  const otherCredentialDigest = createHmac("sha256", pepper).update(rawOtherCredential).digest("base64url");
  assert.notEqual(credentialDigest, rawCredential);
  const inserted = await pool.query(`INSERT INTO identity_sessions
    (user_id,provider_id,provider_issuer,provider_subject,credential_digest,refresh_token_digest,
     token_ciphertext,token_nonce,token_auth_tag,expires_at,absolute_expires_at)
    VALUES($1,'test-provider',$2,'provider-user-1',$3,'refresh-digest',
      'ciphertext','nonce','tag',now()+interval '30 minutes',now()+interval '7 days') RETURNING id`, [userId,issuer,credentialDigest]);
  const sessionId = inserted.rows[0].id;
  const otherInserted = await pool.query(`INSERT INTO identity_sessions
    (user_id,provider_id,provider_issuer,provider_subject,credential_digest,refresh_token_digest,
     token_ciphertext,token_nonce,token_auth_tag,expires_at,absolute_expires_at)
    VALUES($1,'test-provider',$2,'provider-user-2',$3,'other-refresh-digest',
      'ciphertext','nonce','tag',now()+interval '30 minutes',now()+interval '7 days') RETURNING id`,
    [otherUserId,issuer,otherCredentialDigest]);
  const otherSessionId = otherInserted.rows[0].id;

  // Exercise the exact non-owner, non-BYPASSRLS role the server will inherit.
  const runtimeClient = await pool.connect();
  try {
    await runtimeClient.query("BEGIN");
    await runtimeClient.query("SET LOCAL ROLE renaissance_runtime");
    await runtimeClient.query("SELECT set_config('app.user_id',$1,true)", [userId]);
    await runtimeClient.query("SELECT set_config('app.identity_issuer',$1,true)", [issuer]);
    await runtimeClient.query("SELECT set_config('app.identity_subject',$1,true)", ["provider-user-1"]);
    await runtimeClient.query("SELECT set_config('app.session_credential_digest',$1,true)", [credentialDigest]);
    const visibleUser = await runtimeClient.query("SELECT id FROM users WHERE id=$1", [userId]);
    assert.equal(visibleUser.rowCount, 1, "runtime role can resolve the scoped internal user");
    const hiddenUser = await runtimeClient.query("SELECT id FROM users WHERE id=$1", [otherUserId]);
    assert.equal(hiddenUser.rowCount, 0, "runtime role cannot read another user's row");
    const visibleSession = await runtimeClient.query("SELECT id FROM identity_sessions WHERE id=$1", [sessionId]);
    assert.equal(visibleSession.rowCount, 1, "runtime role can read the credential-scoped session");
    const hiddenSession = await runtimeClient.query("SELECT id FROM identity_sessions WHERE id=$1", [otherSessionId]);
    assert.equal(hiddenSession.rowCount, 0, "runtime role cannot read another credential's session");

    const runtimeDigest = "runtime-" + credentialDigest;
    await runtimeClient.query("SELECT set_config('app.session_credential_digest',$1,true)", [runtimeDigest]);
    const runtimeInsert = await runtimeClient.query(`INSERT INTO identity_sessions
      (user_id,provider_id,provider_issuer,provider_subject,credential_digest,refresh_token_digest,
       token_ciphertext,token_nonce,token_auth_tag,expires_at,absolute_expires_at)
      VALUES($1,'test-provider',$2,'provider-user-1',$3,'runtime-refresh-digest',
        'ciphertext','nonce','tag',now()+interval '30 minutes',now()+interval '7 days') RETURNING id`,
      [userId, issuer, runtimeDigest]);
    assert.equal(runtimeInsert.rowCount, 1, "runtime role can insert a session for its scoped user");

    await runtimeClient.query("SELECT set_config('app.session_credential_digest',$1,true)", [credentialDigest]);
    const runtimeUpdate = await runtimeClient.query(
      "UPDATE identity_sessions SET state_version=state_version+1 WHERE id=$1 RETURNING id",
      [sessionId]
    );
    assert.equal(runtimeUpdate.rowCount, 1, "runtime role can update its scoped session");
    const crossUserUpdate = await runtimeClient.query(
      "UPDATE identity_sessions SET state_version=state_version+1 WHERE id=$1 RETURNING id",
      [otherSessionId]
    );
    assert.equal(crossUserUpdate.rowCount, 0, "runtime role cannot update another user's session");
    await runtimeClient.query("SAVEPOINT expected_rls_rejection");
    await assert.rejects(
      () => runtimeClient.query(`INSERT INTO identity_sessions
        (user_id,provider_id,provider_issuer,provider_subject,credential_digest,refresh_token_digest,
         token_ciphertext,token_nonce,token_auth_tag,expires_at,absolute_expires_at)
        VALUES($1,'test-provider',$2,'provider-user-2',$3,'forged-refresh',
          'ciphertext','nonce','tag',now()+interval '30 minutes',now()+interval '7 days')`,
        [otherUserId, issuer, credentialDigest]),
      /row-level security policy/,
      "runtime role cannot create a session for another user"
    );
    await runtimeClient.query("ROLLBACK TO SAVEPOINT expected_rls_rejection");
    await runtimeClient.query("RELEASE SAVEPOINT expected_rls_rejection");

    await assert.rejects(
      () => runtimeClient.query("SELECT * FROM unrelated_private_data"),
      /permission denied/,
      "runtime role must not read unrelated application tables"
    );
    await runtimeClient.query("ROLLBACK");
  } finally {
    runtimeClient.release();
  }

  let providerRefreshCalls = 0;
  const claims = await Promise.all(Array.from({length:20}, async (_, index) => {
    const result = await (index % 2 ? pool : poolB).query(`
      UPDATE identity_sessions SET refresh_state='in_flight',refresh_attempt_id=$2,
        refresh_lease_until=now()+interval '30 seconds',state_version=state_version+1
      WHERE id=$1 AND status='active' AND refresh_state='idle' RETURNING refresh_attempt_id,generation`,
      [sessionId, randomUUID()]);
    if (result.rows.length === 1) {
      // This simulates the application rule: a provider call is made only by
      // the worker that won the durable PostgreSQL claim.
      providerRefreshCalls += 1;
    }
    return result;
  }));
  const winners = claims.flatMap(result => result.rows);
  assert.equal(winners.length, 1, "exactly one concurrent worker may claim a refresh");
  assert.equal(providerRefreshCalls, 1, "exactly one winning claim may call the provider");

  const attempts = await Promise.all(Array.from({length:20}, (_, index) => (index % 2 ? pool : poolB).query(`
    UPDATE identity_sessions SET status='revoked',revoked_at=now(),revoke_reason='test_logout',
      refresh_state='idle',refresh_attempt_id=NULL,refresh_lease_until=NULL,state_version=state_version+1
    WHERE id=$1 AND status='active' RETURNING id`, [sessionId])));
  assert.equal(attempts.reduce((sum, result) => sum + result.rowCount, 0), 1, "logout is terminal and only one concurrent logout wins");
  const staleCompletion = await pool.query(`
    UPDATE identity_sessions SET refresh_state='idle',generation=generation+1
    WHERE id=$1 AND status='active' AND refresh_state='in_flight' AND refresh_attempt_id=$2 RETURNING id`,
    [sessionId, winners[0].refresh_attempt_id]);
  assert.equal(staleCompletion.rowCount, 0, "a stale refresh worker cannot reactivate a revoked session");
  const final = await pool.query("SELECT status,revoked_at FROM identity_sessions WHERE id=$1", [sessionId]);
  assert.equal(final.rows[0].status, "revoked");
  assert.ok(final.rows[0].revoked_at);
});
