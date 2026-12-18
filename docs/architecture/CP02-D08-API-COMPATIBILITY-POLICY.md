# CP02 D08 — API and Android Compatibility Policy

Status: **CEO APPROVED**

## Supported Android baseline
- Minimum supported Android version: API 26.
- This policy matches the current Android app `minSdk = 26`.
- A change to the minimum supported version requires a separate product compatibility review and CEO approval.

## API versioning
- Current API major version: `v1`.
- Versioned routes remain under `/api/v1`.
- Every success and failure response includes `meta.apiVersion = "v1"` and the `X-API-Version: v1` response header.
- Unknown or malformed API versions must fail closed. No implicit fallback to another major version.
- This is response identification, not a negotiated version upgrade protocol.

## Deprecation policy
- A deprecated API version remains supported for at least 180 days after formal deprecation notice.
- The 180-day period is a minimum, not an automatic retirement date.
- Do not retire a version while supported active clients still depend on it.
- Communicate the replacement version and migration path in the formal notice.

## Release governance
- Review API/client compatibility and deprecation status at every stable release.
- No fixed release cadence is implied by this policy.
- API retirement and supported-client changes require a documented compatibility review before release.

## Scope boundary
This policy does not activate login, tokens, providers, sessions, or synchronization. It does not authorize production migrations, merge, deployment, or release.
