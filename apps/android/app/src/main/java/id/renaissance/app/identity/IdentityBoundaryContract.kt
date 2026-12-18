package id.renaissance.app.identity

/**
 * Provider-neutral contract shape for a future server-verified identity.
 *
 * This is a data contract only. CP02 does not parse JWTs, call session endpoints,
 * persist remote principals, or establish authentication on the Android client.
 */
const val IDENTITY_CONTRACT_VERSION = "v1"

enum class IdentityAssuranceLevel {
    LOW,
    STANDARD,
    HIGH
}

data class VerifiedServerIdentityContract(
    val subject: String,
    val issuer: String,
    val audience: String,
    val issuedAtEpochSeconds: Long,
    val expiresAtEpochSeconds: Long,
    val assuranceLevel: IdentityAssuranceLevel,
    val mfaVerified: Boolean
) {
    init {
        require(subject.isNotBlank()) { "Identity subject must not be blank." }
        require(issuer.isNotBlank()) { "Identity issuer must not be blank." }
        require(audience.isNotBlank()) { "Identity audience must not be blank." }
        require(issuedAtEpochSeconds > 0) { "Identity issue time must be positive." }
        require(expiresAtEpochSeconds > issuedAtEpochSeconds) {
            "Identity expiry must be later than issue time."
        }
    }
}

/**
 * Minimal server principal reference for future API response contracts.
 * Roles and authorization decisions remain server-owned and are intentionally
 * excluded from Android's local authorization model.
 */
data class VerifiedServerPrincipalContract(
    val principalId: String,
    val identity: VerifiedServerIdentityContract
) {
    init {
        require(principalId.isNotBlank()) { "Principal ID must not be blank." }
        require(principalId == identity.subject) {
            "Principal ID must match the verified identity subject."
        }
    }
}

/**
 * Explicit CP02 guard. These capabilities stay disabled until a separately
 * approved provider, endpoint contract, threat review, and activation checkpoint.
 */
object IdentityBoundaryPolicy {
    const val REMOTE_LOGIN_ENABLED = false
    const val TOKEN_STORAGE_ENABLED = false
    const val SESSION_REFRESH_ENABLED = false
    const val REMOTE_PRINCIPAL_PERSISTENCE_ENABLED = false
    const val CROSS_DEVICE_SYNC_ENABLED = false

    fun mayCallSessionEndpoint(path: String): Boolean {
        // The current web GET /api/v1/session can refresh cookies; Android must not call it.
        return path.substringBefore("?") != "/api/v1/session" && REMOTE_LOGIN_ENABLED
    }
}
