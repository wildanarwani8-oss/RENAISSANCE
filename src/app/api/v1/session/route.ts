import { randomUUID } from "node:crypto";
import { readdir } from "node:fs/promises";
import { apiFailure, apiSuccess } from "@/shared/api/response";
import { noStore } from "@/shared/api/no-store";
import {
  applicationSessionCookies, clearApplicationSessionCookies, isValidApplicationSessionCsrf,
  isSupabaseAccessTokenExpired, readApplicationSessionCredential, refreshSession, revokeSession, signInWithPassword, verifySupabaseAccessToken,
} from "@/modules/identity/supabase";
import {
  claimApplicationSessionRefresh, completeApplicationSessionRefresh, createApplicationSession, markApplicationSessionRefreshUncertain, readApplicationSession, resolveInternalUserId, revokeApplicationSession, touchApplicationSession,
} from "@/modules/identity/postgres-session-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type LoginStage = "supabase_password_exchange" | "provider_identity_verification" | "internal_user_resolution" | "application_session_creation";
const SAFE_LOGIN_ERROR_CODES = new Set([
  "AUTHENTICATION_FAILED", "SUPABASE_AUTH_UNAVAILABLE", "INVALID_AUTH_RESPONSE",
  "IDENTITY_VERIFICATION_FAILED", "PROVIDER_IDENTITY_INVALID", "INTERNAL_USER_NOT_PROVISIONED",
  "ACTIVE_INTERNAL_USER_REQUIRED", "SUPABASE_CONFIGURATION_MISSING",
  "SESSION_LOOKUP_PEPPER_MISSING", "SESSION_LOOKUP_PEPPER_INVALID",
  "SESSION_REFRESH_PEPPER_MISSING", "SESSION_REFRESH_PEPPER_INVALID",
  "SESSION_TOKEN_ENCRYPTION_KEY_MISSING", "SESSION_TOKEN_ENCRYPTION_KEY_INVALID",
]);
function safeDatabaseErrorCode(error: unknown): string | null {
  if (!error || typeof error !== "object" || !("code" in error)) return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && /^[0-9A-Z]{5}$/.test(code) ? code : null;
}

function safeRuntimeErrorDetails(error: unknown): {
  runtimeErrorName: string | null;
  runtimeErrorSyscall: string | null;
  runtimeErrorErrno: number | null;
  runtimeCauseCode: string | null;
  runtimeCauseSyscall: string | null;
} {
  const details = (value: unknown) => {
    if (!value || typeof value !== "object") return null;
    const item = value as { name?: unknown; code?: unknown; syscall?: unknown; errno?: unknown; cause?: unknown };
    return {
      name: typeof item.name === "string" && /^[A-Za-z][A-Za-z0-9]{0,39}$/.test(item.name) ? item.name : null,
      code: typeof item.code === "string" && /^[0-9A-Z_]{1,32}$/.test(item.code) ? item.code : null,
      syscall: typeof item.syscall === "string" && /^[a-z_]{1,32}$/.test(item.syscall) ? item.syscall : null,
      errno: typeof item.errno === "number" && Number.isSafeInteger(item.errno) ? item.errno : null,
      cause: item.cause,
    };
  };
  const current = details(error);
  const cause = current ? details(current.cause) : null;
  return {
    runtimeErrorName: current?.name ?? null,
    runtimeErrorSyscall: current?.syscall ?? null,
    runtimeErrorErrno: current?.errno ?? null,
    runtimeCauseCode: cause?.code ?? null,
    runtimeCauseSyscall: cause?.syscall ?? null,
  };
}
async function safeRuntimeResourceDetails(): Promise<{
  runtimeNodeVersion: string;
  runtimeOpenFileDescriptorCount: number | null;
  runtimeActiveResourceCount: number | null;
}> {
  let runtimeOpenFileDescriptorCount: number | null = null;
  let runtimeActiveResourceCount: number | null = null;
  try {
    // Linux Preview runtimes expose this read-only view; the count is approximate
    // because reading the directory may itself briefly allocate a descriptor.
    runtimeOpenFileDescriptorCount = (await readdir("/proc/self/fd")).length;
  } catch {
    // Keep diagnostics safe and portable when procfs is unavailable.
  }
  try {
    runtimeActiveResourceCount = process.getActiveResourcesInfo().length;
  } catch {
    // This metric is optional and must never interfere with login error handling.
  }
  return {
    runtimeNodeVersion: process.version,
    runtimeOpenFileDescriptorCount,
    runtimeActiveResourceCount,
  };
}
function safeLoginErrorCode(error: unknown): string {
  if (!(error instanceof Error)) return "UNCLASSIFIED";
  if (SAFE_LOGIN_ERROR_CODES.has(error.message)) return error.message;
  if (error.message.includes("SUPABASE_URL") || error.message.includes("SUPABASE_PUBLISHABLE_KEY")) return "SUPABASE_CONFIGURATION_MISSING";
  return "UNCLASSIFIED";
}
function isAllowedBrowserOrigin(value: string | null): boolean {
  const configured=process.env.AUTH_ALLOWED_ORIGINS; if(!configured||!value)return false;
  let origin:string; try{const u=new URL(value);if(u.origin!==value||u.username||u.password)return false;origin=u.origin;}catch{return false;}
  return configured.split(",").map(x=>x.trim()).some(x=>{try{const u=new URL(x);return u.origin===x&&!u.username&&!u.password&&u.origin===origin;}catch{return false;}});
}
export async function GET(request:Request):Promise<Response>{
  try {
    const credential=readApplicationSessionCredential(request);
    if(!credential)return noStore(apiFailure("UNAUTHENTICATED","Sesi masuk belum tersedia atau tidak valid.",{status:401}));
    const session=await readApplicationSession(credential);
    if(!session)return noStore(apiFailure("UNAUTHENTICATED","Sesi masuk belum tersedia atau tidak valid.",{status:401}));
    let identity=await verifySupabaseAccessToken(session.tokens.accessToken);
    if(!identity && isSupabaseAccessTokenExpired(session.tokens.accessToken)){
      const claim=await claimApplicationSessionRefresh(credential);
      if(!claim)return noStore(apiFailure("SESSION_REFRESH_BUSY","Sesi sedang diperbarui. Coba lagi sebentar.",{status:503}));
      try{
        const refreshed=await refreshSession(claim.tokens.refreshToken);
        const verified=await verifySupabaseAccessToken(refreshed.access_token);
        if(!verified||verified.subject!==claim.providerSubject||verified.issuer!==claim.providerIssuer||
          (claim.providerSessionId!==null&&verified.sessionId!==claim.providerSessionId))
          throw new Error("REFRESH_IDENTITY_BINDING_FAILED");
        const committed=await completeApplicationSessionRefresh(credential,claim,{accessToken:refreshed.access_token,refreshToken:refreshed.refresh_token});
        if(!committed)return noStore(apiFailure("UNAUTHENTICATED","Sesi masuk telah dicabut.",{status:401}));
        identity=verified;
      }catch{
        await markApplicationSessionRefreshUncertain(credential,claim.attemptId);
        return noStore(apiFailure("SESSION_REFRESH_UNCERTAIN","Sesi perlu masuk ulang untuk melindungi akun.",{status:401}));
      }
    }
    if(!identity||identity.subject!==session.providerSubject||identity.issuer!==session.providerIssuer||
      (session.providerSessionId!==null&&identity.sessionId!==session.providerSessionId)){
      await revokeApplicationSession(credential,"provider_identity_mismatch");
      return noStore(apiFailure("UNAUTHENTICATED","Sesi masuk belum tersedia atau tidak valid.",{status:401}));
    }
    if(!await touchApplicationSession(credential))return noStore(apiFailure("UNAUTHENTICATED","Sesi masuk sudah berakhir.",{status:401}));
    return noStore(apiSuccess({authenticated:true,user:{id:session.userId,email:identity.email??null}}));
  } catch {
    return noStore(apiFailure("SESSION_UNAVAILABLE","Layanan sesi sementara tidak tersedia.",{status:503}));
  }
}
export async function POST(request:Request):Promise<Response>{
  if(!isAllowedBrowserOrigin(request.headers.get("origin")))return noStore(apiFailure("FORBIDDEN","Asal permintaan tidak diizinkan.",{status:403}));
  let email="",password="";
  try{const form=await request.formData();email=String(form.get("email")??"").trim();password=String(form.get("password")??"");}
  catch{return noStore(apiFailure("BAD_REQUEST","Form login tidak valid.",{status:400}));}
  if(!email||email.length>320||!password||password.length>1024)return noStore(apiFailure("BAD_REQUEST","Email atau kata sandi tidak valid.",{status:400}));
  const requestId=randomUUID();
  let stage:LoginStage="supabase_password_exchange";
  try{
    const tokens=await signInWithPassword(email,password);
    stage="provider_identity_verification";
    const identity=await verifySupabaseAccessToken(tokens.access_token);
    if(!identity)throw new Error("PROVIDER_IDENTITY_INVALID");
    stage="internal_user_resolution";
    const userId=await resolveInternalUserId("supabase-auth",identity.subject);
    if(!userId)throw new Error("INTERNAL_USER_NOT_PROVISIONED");
    stage="application_session_creation";
    const session=await createApplicationSession({
      userId,providerId:"supabase-auth",providerIssuer:identity.issuer,providerSubject:identity.subject,
      providerSessionId:identity.sessionId,tokens:{accessToken:tokens.access_token,refreshToken:tokens.refresh_token},
    });
    const response=new Response(null,{status:303,headers:{Location:new URL("/learn",request.url).toString()}});
    for(const value of applicationSessionCookies(session.credential))response.headers.append("Set-Cookie",value);
    return noStore(response);
  }catch(error){
    const runtimeResources = await safeRuntimeResourceDetails();
    console.error("[auth.login_failed]",JSON.stringify({requestId,stage,code:safeLoginErrorCode(error),databaseCode:safeDatabaseErrorCode(error),...safeRuntimeErrorDetails(error),...runtimeResources}));
    return noStore(Response.redirect(new URL("/login?error=invalid",request.url),303));
  }
}
export async function DELETE(request:Request):Promise<Response>{
  if(!isAllowedBrowserOrigin(request.headers.get("origin"))||!isValidApplicationSessionCsrf(request))
    return noStore(apiFailure("FORBIDDEN","Asal atau token keamanan permintaan tidak valid.",{status:403}));
  const credential=readApplicationSessionCredential(request);
  if(!credential)return noStore(apiFailure("UNAUTHENTICATED","Sesi masuk belum tersedia.",{status:401}));
  try{
    const session=await readApplicationSession(credential);
    const revoked=await revokeApplicationSession(credential,"user_logout");
    const providerRevocation=session?await revokeSession(session.tokens.accessToken):"NOT_ATTEMPTED";
    const response=apiSuccess({authenticated:false,localRevocation:revoked,providerRevocation});
    for(const value of clearApplicationSessionCookies())response.headers.append("Set-Cookie",value);
    return noStore(response);
  }catch{
    const response=apiFailure("SESSION_UNAVAILABLE","Layanan sesi sementara tidak tersedia.",{status:503});
    for(const value of clearApplicationSessionCookies())response.headers.append("Set-Cookie",value);
    return noStore(response);
  }
}
