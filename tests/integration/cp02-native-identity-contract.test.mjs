import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const route = read("../../src/app/api/v1/native/session/route.ts");
const passkeyRoute = read("../../src/app/api/v1/native/passkey/route.ts");
const adapter = read("../../src/modules/identity/supabase.ts");
const android = read("../../apps/android/app/src/main/java/id/renaissance/app/identity/NativeIdentityRepository.kt");
const manifest = read("../../apps/android/app/src/main/AndroidManifest.xml");
const gradle = read("../../apps/android/app/build.gradle.kts");

test("native login provisions a server-owned internal identity and opaque session", () => {
  assert.match(route, /signInWithPassword/);
  assert.match(route, /resolveInternalUserId\("supabase-auth"/);
  assert.match(route, /createApplicationSession/);
  assert.match(route, /SESSION_UNAVAILABLE/);
});
test("native bearer credentials use the existing server-side session verifier", () => {
  assert.match(route, /createSupabaseIdentityAdapter\(\)\.sessions\.verify\(request\)/);
  assert.match(route, /revokeApplicationSession/);
  assert.match(adapter, /bearer \?\? cookies\(request\)\.get\("lyceum_session"\)/);
  assert.doesNotMatch(route, /body.*userId|userId.*body/);
});
test("Android keeps Guest local and protects opaque credentials with Android Keystore AES-GCM", () => {
  assert.match(android, /data object Guest/);
  assert.match(android, /AndroidKeyStore/);
  assert.match(android, /AES\/GCM\/NoPadding/);
  assert.match(android, /vault\.clear\(\)/);
});
test("Android network access requires HTTPS and INTERNET permission", () => {
  assert.match(android, /startsWith\("https:\/\/"\)/);
  assert.match(manifest, /android.permission.INTERNET/);
  assert.match(gradle, /RENAISSANCE_API_BASE_URL/);
});

test("Android profile exposes Guest and login/logout UI with opt-in endpoint configuration", () => {
  const activity = read("../../apps/android/app/src/main/java/id/renaissance/app/MainActivity.kt");
  assert.match(activity, /NativeIdentityPanel/);
  assert.match(activity, /PREVIEW BUILD \$\{BuildConfig\.VERSION_NAME\}/);
  assert.match(activity, /OutlinedTextField/);
  const home = activity.slice(activity.indexOf("private fun RenaissanceHome("));
  assert.ok(home.includes("NativeIdentityPanel(nativeIdentity, identityState, onIdentityStateChange)"));
  assert.match(activity, /repository\.isConfigured/);
  assert.match(activity, /repository\.login/);
  assert.match(activity, /repository\.logout/);
  assert.match(android, /val isConfigured: Boolean get\(\) = baseUrl\.startsWith\("https:\/\/"\)/);
});

test("native passkey flow proxies challenge and verification through Supabase Auth", () => {
  assert.match(passkeyRoute, /passkeys\/authentication\/options/);
  assert.match(passkeyRoute, /passkeys\/authentication\/verify/);
  assert.match(passkeyRoute, /passkeys\/registration\/options/);
  assert.match(passkeyRoute, /passkeys\/registration\/verify/);
  assert.match(passkeyRoute, /sessions\.verify\(request\)/);
  assert.match(passkeyRoute, /verifySupabaseAccessToken/);
  assert.match(passkeyRoute, /resolveInternalUserId\("supabase-auth"/);
  assert.match(passkeyRoute, /createApplicationSession/);
  assert.doesNotMatch(passkeyRoute, /SUPABASE_SERVICE_ROLE|SUPABASE_SECRET_KEY/);
});

test("Android uses Credential Manager for passkeys and keeps email/password as recovery", () => {
  assert.match(android, /CredentialManager\.create/);
  assert.match(android, /GetPublicKeyCredentialOption/);
  assert.match(android, /authenticationResponseJson/);
  assert.match(android, /CreatePublicKeyCredentialRequest/);
  assert.match(android, /registrationResponseJson/);
  assert.match(android, /registerPasskey/);
  assert.match(android, /loginWithPasskey/);
  assert.match(android, /passkeyRequest/);
  assert.match(gradle, /androidx\.credentials:credentials:1\.6\.0/);
  assert.match(gradle, /credentials-play-services-auth:1\.6\.0/);
  const activity = read("../../apps/android/app/src/main/java/id/renaissance/app/MainActivity.kt");
  assert.match(activity, /Masuk dengan Passkey/);
  assert.match(activity, /Daftarkan Passkey pada Perangkat Ini/);
  assert.match(activity, /Kata sandi pemulihan/);
});
