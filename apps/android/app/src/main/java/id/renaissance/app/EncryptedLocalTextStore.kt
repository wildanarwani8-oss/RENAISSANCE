package id.renaissance.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Encrypts local user text before it reaches SharedPreferences.
 * The AES key is non-exportable and protected by Android Keystore.
 * Legacy plaintext values are migrated in-place on first successful read.
 */
internal class EncryptedLocalTextStore(
    context: Context,
    preferencesName: String,
) {
    private val preferences = context.applicationContext.getSharedPreferences(preferencesName, Context.MODE_PRIVATE)

    @Synchronized
    fun getString(key: String, defaultValue: String): String {
        val stored = preferences.getString(key, null) ?: return defaultValue
        if (stored.startsWith(ENCRYPTED_PREFIX)) {
            return decrypt(stored.removePrefix(ENCRYPTED_PREFIX))
        }

        // Migrate legacy plaintext atomically. If encryption fails, fail closed
        // and leave the original value untouched for a later recovery attempt.
        val encrypted = ENCRYPTED_PREFIX + encrypt(stored)
        check(preferences.edit().putString(key, encrypted).commit()) {
            "Unable to persist encrypted local data."
        }
        return stored
    }

    @Synchronized
    fun putString(key: String, value: String) {
        val encrypted = ENCRYPTED_PREFIX + encrypt(value)
        check(preferences.edit().putString(key, encrypted).commit()) {
            "Unable to persist encrypted local data."
        }
    }

    private fun encrypt(value: String): String {
        val clear = value.toByteArray(Charsets.UTF_8)
        try {
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.ENCRYPT_MODE, key())
            val packed = cipher.iv + cipher.doFinal(clear)
            return Base64.encodeToString(packed, Base64.NO_WRAP)
        } finally {
            clear.fill(0)
        }
    }

    private fun decrypt(encoded: String): String {
        val packed = Base64.decode(encoded, Base64.NO_WRAP)
        require(packed.size > IV_LENGTH) { "Encrypted local data is invalid." }
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(
            Cipher.DECRYPT_MODE,
            key(),
            GCMParameterSpec(TAG_LENGTH_BITS, packed.copyOfRange(0, IV_LENGTH)),
        )
        val clear = cipher.doFinal(packed.copyOfRange(IV_LENGTH, packed.size))
        return try {
            clear.toString(Charsets.UTF_8)
        } finally {
            clear.fill(0)
        }
    }

    private fun key(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        (keyStore.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }

        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
        generator.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .setKeySize(KEY_SIZE_BITS)
                .build(),
        )
        return generator.generateKey()
    }

    private companion object {
        const val ANDROID_KEYSTORE = "AndroidKeyStore"
        const val KEY_ALIAS = "renaissance.local-data.v1"
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val ENCRYPTED_PREFIX = "enc:v1:"
        const val IV_LENGTH = 12
        const val TAG_LENGTH_BITS = 128
        const val KEY_SIZE_BITS = 256
    }
}
