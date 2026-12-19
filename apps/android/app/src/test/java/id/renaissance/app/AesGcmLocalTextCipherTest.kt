package id.renaissance.app

import java.util.Base64
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Test

class AesGcmLocalTextCipherTest {
    private class TestKeyProvider(var key: SecretKey? = newKey()) : LocalTextKeyProvider {
        override fun existingKey(): SecretKey? = key
        override fun getOrCreateKey(): SecretKey {
            key?.let { return it }
            return newKey().also { key = it }
        }
    }

    @Test fun encryptedTextRoundTripsWithoutPlaintextDisclosure() {
        val cipher = AesGcmLocalTextCipher(TestKeyProvider())
        val clear = "draft rahasia Renaissance"
        val encrypted = cipher.encrypt(clear)
        assertFalse(encrypted.contains(clear))
        assertEquals(clear, cipher.decrypt(encrypted))
    }

    @Test fun missingKeystoreKeyFailsClosedWithoutGeneratingReplacement() {
        val provider = TestKeyProvider()
        val cipher = AesGcmLocalTextCipher(provider)
        val encrypted = cipher.encrypt("keep this draft")
        provider.key = null

        assertThrows(LocalDataKeyUnavailableException::class.java) {
            cipher.decrypt(encrypted)
        }
        assertEquals(null, provider.key)
    }

    @Test fun differentKeyCannotDecryptExistingCiphertext() {
        val encrypted = AesGcmLocalTextCipher(TestKeyProvider()).encrypt("private draft")
        val otherCipher = AesGcmLocalTextCipher(TestKeyProvider())
        assertThrows(Exception::class.java) { otherCipher.decrypt(encrypted) }
    }

    @Test fun modifiedCiphertextFailsAuthentication() {
        val cipher = AesGcmLocalTextCipher(TestKeyProvider())
        val encrypted = cipher.encrypt("integrity protected")
        val packed = Base64.getDecoder().decode(encrypted)
        packed[packed.lastIndex] = (packed.last().toInt() xor 1).toByte()
        val tampered = Base64.getEncoder().encodeToString(packed)

        assertThrows(Exception::class.java) { cipher.decrypt(tampered) }
    }

    companion object {
        private fun newKey(): SecretKey = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
    }
}
