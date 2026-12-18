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
 * Principal IDs and external identity subjects are distinct namespaces and
 * must not be assumed equal. Roles and authorization remain server-owned.
 */
data class VerifiedServerPrincipalContract(
    val principalId: String,
    val identity: VerifiedServerIdentityContract
) {
    init {
        require(principalId.isNotBlank()) { "Principal ID must not be blank." }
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

    /**
     * Identifies the existing web session route, whose GET can refresh tokens
     * and rotate cookies. This is route classification only, not an activation
     * decision for unrelated read-only API endpoints.
     */
    fun isSessionEndpointBlocked(path: String): Boolean {
        val normalizedPath = path.substringBefore("?").trimEnd('/')
        return normalizedPath == "/api/v1/session"
    }
}
