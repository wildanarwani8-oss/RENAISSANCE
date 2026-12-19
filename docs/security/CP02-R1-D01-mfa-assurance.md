# CP02-R1 D01 Provider MFA Assurance

Status: IMPLEMENTED ON REMEDIATION BRANCH; CI VALIDATION PENDING; PROVIDER RUNTIME VALIDATION NOT RUN.

## Implemented checks

The Supabase identity adapter now performs the following sequence:

1. Calls Supabase Auth `/auth/v1/user` with the access token. Claims are not used before the provider accepts the token.
2. Parses claims only after provider validation. Local decoding is explicitly not treated as signature verification.
3. Requires a valid expiration in the future, an issued-at timestamp that is not in the future, the configured Supabase issuer, the authenticated audience, and a subject matching the provider-validated user ID.
4. Marks an identity as HIGH assurance only when the token reports `aal2` and the most recent `amr` entry is `totp` with a timestamp no older than five minutes and not in the future.
5. Otherwise returns standard assurance and `mfaVerified: false`, preserving fail-closed behavior for HIGH-risk authorization.

## Conservative scope

- TOTP is the only AMR method currently accepted as proof of recent MFA.
- Other factor methods remain standard until their exact provider assurance semantics are implemented and tested.
- The application does not yet implement MFA enrollment, challenge, or verification UI.
- No live provider credentials or production configuration were used for this change.
- Authentication remains disabled pending separate CEO authorization.

## Validation

- Regression assertions cover provider-first validation, subject binding, issuer/audience/expiry/issued-at checks, AAL2, latest TOTP method, and five-minute freshness.
- GitHub Actions run for the final commit is the required CI evidence.
- Live Supabase MFA test remains NOT_RUN.

## References

- Supabase MFA guide: https://supabase.com/docs/guides/auth/auth-mfa
- Supabase JWT claims: https://supabase.com/docs/guides/auth/jwt-fields

