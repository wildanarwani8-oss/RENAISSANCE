package id.renaissance.app.production

import android.content.Context
import id.renaissance.app.EncryptedLocalTextStore
import id.renaissance.app.LocalAccountStorageNamespace

/**
 * Android persistence adapter. Run records are encrypted by the existing
 * AES-GCM / Android Keystore implementation before reaching SharedPreferences.
 */
class EncryptedProductionRunTextStore(
    context: Context,
    accountScope: String = LocalAccountStorageNamespace.ANONYMOUS_SCOPE,
) : ProductionRunTextStore {
    private val encryptedStore = EncryptedLocalTextStore(
        context = context.applicationContext,
        preferencesName = LocalAccountStorageNamespace.preferencesName(
            baseName = "renaissance.production.runs.v1",
            accountScope = accountScope,
        ),
    )

    override fun read(key: String): String? {
        require(key.isNotBlank()) { "Production storage key is required." }
        val value = encryptedStore.getString(key, "")
        return value.ifEmpty { null }
    }

    override fun write(key: String, value: String) {
        require(key.isNotBlank()) { "Production storage key is required." }
        encryptedStore.putString(key, value)
    }
}
