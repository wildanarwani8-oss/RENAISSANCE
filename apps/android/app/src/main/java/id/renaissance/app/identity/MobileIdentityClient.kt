package id.renaissance.app.identity

import id.renaissance.app.network.ApiEnvironment

/**
 * Compatibility shell only. Every operation is fail-closed until a separate
 * identity activation checkpoint receives explicit CEO approval.
 *
 * This class intentionally performs no network I/O and never accesses tokens.
 */
data class MobileAccount(val id: String, val email: String?)

@Suppress("UNUSED_PARAMETER")
class MobileIdentityClient(
    environment: ApiEnvironment,
    tokenStore: SecureTokenStore,
) {
    suspend fun signIn(email: String, password: String): MobileAccount {
        IdentityBoundaryPolicy.requireRemoteLoginEnabled()
    }

    suspend fun currentSession(): MobileAccount {
        IdentityBoundaryPolicy.requireSessionRefreshEnabled()
    }

    suspend fun signOut() {
        IdentityBoundaryPolicy.requireRemoteLoginEnabled()
    }
}
