package id.renaissance.app.identity

import android.content.Context

/**
 * Disabled compatibility shell. CP02 must not persist access or refresh tokens.
 * clear() remains available so any legacy value can be removed safely.
 */
class SecureTokenStore(context: Context) {
    private val preferences = context.applicationContext.getSharedPreferences(
        "renaissance_identity_v1",
        Context.MODE_PRIVATE,
    )

    fun save(accessToken: String, refreshToken: String) {
        IdentityBoundaryPolicy.requireTokenStorageEnabled()
    }

    fun read(): Pair<String, String>? {
        IdentityBoundaryPolicy.requireTokenStorageEnabled()
    }

    fun clear() {
        check(preferences.edit().remove(TOKEN_KEY).commit()) {
            "Unable to clear legacy mobile identity tokens."
        }
    }

    private companion object {
        const val TOKEN_KEY = "encrypted_token_pair"
    }
}
