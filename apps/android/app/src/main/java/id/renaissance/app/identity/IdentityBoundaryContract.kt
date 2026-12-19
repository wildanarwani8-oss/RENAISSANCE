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
    HIGH;

    companion object {
        fun fromWireValue(value: String?): IdentityAssuranceLevel? =
            when (value?.trim()?.lowercase()) {
                "low" -> LOW
                "standard" -> STANDARD
                "high" -> HIGH
                else -> null
            }

        fun requireKnown(value: String?): IdentityAssuranceLevel =
            fromWireValue(value) ?: throw IllegalArgumentException("Unknown identity assurance level.")
    }
}

object IdentityClockPolicy {
    const val MAX_ASSERTION_CLOCK_SKEW_SECONDS = 60L

    fun isWithinAllowedSkew(
        assertionEpochSeconds: Long,
        trustedServerEpochSeconds: Long,
        allowedSkewSeconds: Long = MAX_ASSERTION_CLOCK_SKEW_SECONDS,
    ): Boolean {
        if (assertionEpochSeconds <= 0 || trustedServerEpochSeconds <= 0 || allowedSkewSeconds < 0) return false
        val difference = if (assertionEpochSeconds >= trustedServerEpochSeconds) {
            assertionEpochSeconds - trustedServerEpochSeconds
        } else {
            trustedServerEpochSeconds - assertionEpochSeconds
        }
        return difference <= allowedSkewSeconds
    }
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

    fun hasRequiredAssurance(required: IdentityAssuranceLevel): Boolean {
        val meetsLevel = assuranceLevel.ordinal >= required.ordinal
        return meetsLevel && (required != IdentityAssuranceLevel.HIGH || mfaVerified)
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

/** Explicit fail-closed CP02 boundary. Authentication requires a separate CEO approval. */
class AuthenticationDisabledException : IllegalStateException(
    "Mobile authentication is disabled in CP02."
)

object IdentityBoundaryPolicy {
    const val REMOTE_LOGIN_ENABLED = false
    const val TOKEN_STORAGE_ENABLED = false
    const val SESSION_REFRESH_ENABLED = false
    const val REMOTE_PRINCIPAL_PERSISTENCE_ENABLED = false
    const val CROSS_DEVICE_SYNC_ENABLED = false

    fun requireRemoteLoginEnabled(): Nothing {
        check(REMOTE_LOGIN_ENABLED) { "Mobile login is disabled." }
        throw AuthenticationDisabledException()
    }

    fun requireTokenStorageEnabled(): Nothing {
        check(TOKEN_STORAGE_ENABLED) { "Mobile token storage is disabled." }
        throw AuthenticationDisabledException()
    }

    fun requireSessionRefreshEnabled(): Nothing {
        check(SESSION_REFRESH_ENABLED) { "Mobile session refresh is disabled." }
        throw AuthenticationDisabledException()
    }

    /**
     * Android must not call either web or mobile session routes. The web GET
     * route can rotate cookies; the mobile route is intentionally unavailable.
     */
    fun isSessionEndpointBlocked(path: String): Boolean {
        val normalizedPath = path.substringBefore("?").trimEnd('/')
        return normalizedPath == "/api/v1/session" ||
            normalizedPath == "/api/v1/mobile/session"
    }
}
