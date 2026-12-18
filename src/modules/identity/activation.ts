/**
 * Runtime activation gate for identity-related endpoints.
 * Identity remains disabled unless a future CEO-approved environment explicitly opts in.
 */
export function isIdentityRuntimeEnabled(): boolean {
  return process.env.RENAISSANCE_IDENTITY_RUNTIME === "enabled";
}
