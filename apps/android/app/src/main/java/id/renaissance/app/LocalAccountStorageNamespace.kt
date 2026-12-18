package id.renaissance.app

import java.security.MessageDigest

/**
 * Produces a non-reversible local storage namespace for each account scope.
 * "anonymous" preserves the existing local-only draft namespace for migration.
 * A future verified principal ID may be supplied only after separate auth approval.
 */
object LocalAccountStorageNamespace {
    fun preferencesName(baseName: String, accountScope: String): String {
        require(baseName.isNotBlank()) { "Storage name must not be blank." }
        require(accountScope.isNotBlank()) { "Account scope must not be blank." }
        if (accountScope == ANONYMOUS_SCOPE) return baseName

        val digest = MessageDigest.getInstance("SHA-256")
            .digest(accountScope.toByteArray(Charsets.UTF_8))
            .joinToString("") { byte -> "%02x".format(byte) }
        return "$baseName.account.$digest"
    }

    const val ANONYMOUS_SCOPE = "anonymous"
}
