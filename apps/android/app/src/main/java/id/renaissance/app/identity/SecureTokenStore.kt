package id.renaissance.app.identity
import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Encrypts the token pair with a non-exportable Android Keystore key. */
class SecureTokenStore(context: Context) {
    private val preferences = context.applicationContext.getSharedPreferences("renaissance_identity_v1", Context.MODE_PRIVATE)
    @Synchronized fun save(accessToken: String, refreshToken: String) {
        require(accessToken.isNotBlank() && refreshToken.isNotBlank())
        val clear = "$accessToken\n$refreshToken".toByteArray(Charsets.UTF_8)
        val cipher = Cipher.getInstance(TRANSFORMATION); cipher.init(Cipher.ENCRYPT_MODE, key())
        val packed = cipher.iv + cipher.doFinal(clear)
        check(preferences.edit().putString(TOKEN_KEY, Base64.encodeToString(packed, Base64.NO_WRAP)).commit())
        clear.fill(0)
    }
    @Synchronized fun read(): Pair<String, String>? {
        val encoded = preferences.getString(TOKEN_KEY, null) ?: return null
        return try {
            val packed = Base64.decode(encoded, Base64.NO_WRAP); require(packed.size > IV_LENGTH)
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, packed.copyOfRange(0, IV_LENGTH)))
            val clear = cipher.doFinal(packed.copyOfRange(IV_LENGTH, packed.size))
            val values = clear.toString(Charsets.UTF_8).split('\n', limit = 2); clear.fill(0)
            if (values.size == 2 && values.all(String::isNotBlank)) values[0] to values[1] else null
        } catch (_: Exception) { clear(); null }
    }
    @Synchronized fun clear() { preferences.edit().remove(TOKEN_KEY).commit() }
    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true).setKeySize(256).build())
        return generator.generateKey()
    }
    private companion object { const val KEY_ALIAS="renaissance.mobile.identity.v1"; const val TOKEN_KEY="encrypted_token_pair"; const val TRANSFORMATION="AES/GCM/NoPadding"; const val IV_LENGTH=12 }
}
