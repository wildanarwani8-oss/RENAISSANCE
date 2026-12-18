package id.renaissance.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyStore
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal interface LocalTextKeyProvider {
    fun existingKey(): SecretKey?
    fun getOrCreateKey(): SecretKey
}

internal interface LocalTextCipher {
    fun encrypt(value: String): String
    fun decrypt(value: String): String
}

internal class LocalDataKeyUnavailableException : IllegalStateException(
    "The local encryption key is unavailable. Existing encrypted data was preserved."
)

/** AES-256-GCM codec. Decryption never creates a replacement key. */
internal class AesGcmLocalTextCipher(
    private val keyProvider: LocalTextKeyProvider,
) : LocalTextCipher {
    override fun encrypt(value: String): String {
        val clear = value.toByteArray(Charsets.UTF_8)
        try {
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.ENCRYPT_MODE, keyProvider.getOrCreateKey())
            return Base64.getEncoder().encodeToString(cipher.iv + cipher.doFinal(clear))
        } finally {
            clear.fill(0)
        }
    }

    override fun decrypt(value: String): String {
        val packed = Base64.getDecoder().decode(value)
        require(packed.size > IV_LENGTH) { "Encrypted local data is invalid." }
        val key = keyProvider.existingKey() ?: throw LocalDataKeyUnavailableException()
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(
            Cipher.DECRYPT_MODE,
            key,
            GCMParameterSpec(TAG_LENGTH_BITS, packed.copyOfRange(0, IV_LENGTH)),
        )
        val clear = cipher.doFinal(packed.copyOfRange(IV_LENGTH, packed.size))
        return try {
            clear.toString(Charsets.UTF_8)
        } finally {
            clear.fill(0)
        }
    }

    private companion object {
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val IV_LENGTH = 12
        const val TAG_LENGTH_BITS = 128
    }
}

private class AndroidKeystoreLocalTextKeyProvider : LocalTextKeyProvider {
    override fun existingKey(): SecretKey? {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        return keyStore.getKey(KEY_ALIAS, null) as? SecretKey
    }

    override fun getOrCreateKey(): SecretKey {
        existingKey()?.let { return it }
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
        const val KEY_SIZE_BITS = 256
    }
}

/**
 * Encrypts local user text before it reaches SharedPreferences.
 * The AES key is non-exportable and protected by Android Keystore.
 * Legacy plaintext values are migrated in-place on first successful read.
 * If a key is lost/invalidated, reads fail closed and never replace old ciphertext.
 */
internal class EncryptedLocalTextStore(
    context: Context,
    preferencesName: String,
    cipher: LocalTextCipher = AesGcmLocalTextCipher(AndroidKeystoreLocalTextKeyProvider()),
) {
    private val preferences = context.applicationContext.getSharedPreferences(preferencesName, Context.MODE_PRIVATE)
    private val textCipher = cipher

    @Synchronized
    fun getString(key: String, defaultValue: String): String {
        val stored = preferences.getString(key, null) ?: return defaultValue
        if (stored.startsWith(ENCRYPTED_PREFIX)) {
            return textCipher.decrypt(stored.removePrefix(ENCRYPTED_PREFIX))
        }

        val encrypted = ENCRYPTED_PREFIX + textCipher.encrypt(stored)
        check(preferences.edit().putString(key, encrypted).commit()) {
            "Unable to persist encrypted local data."
        }
        return stored
    }

    @Synchronized
    fun putString(key: String, value: String) {
        val encrypted = ENCRYPTED_PREFIX + textCipher.encrypt(value)
        check(preferences.edit().putString(key, encrypted).commit()) {
            "Unable to persist encrypted local data."
        }
    }

    private companion object {
        const val ENCRYPTED_PREFIX = "enc:v1:"
    }
}
