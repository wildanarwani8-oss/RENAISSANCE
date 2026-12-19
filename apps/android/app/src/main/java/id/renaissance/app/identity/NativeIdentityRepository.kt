package id.renaissance.app.identity

import android.app.Activity
import android.content.Context
import androidx.credentials.CredentialManager
import androidx.credentials.CreatePublicKeyCredentialRequest
import androidx.credentials.CreatePublicKeyCredentialResponse
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetPublicKeyCredentialOption
import androidx.credentials.PublicKeyCredential
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.nio.ByteBuffer
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

data class NativeUser(val id: String, val email: String?)
sealed interface IdentityState {
    data object Guest : IdentityState
    data class SignedIn(val user: NativeUser) : IdentityState
}

/** Guest is local-only. Authenticated identity always comes from the backend. */
class NativeIdentityRepository(context: Context, private val baseUrl: String) {
    val isConfigured: Boolean get() = baseUrl.startsWith("https://")
    private val appContext = context.applicationContext

    suspend fun login(email: String, password: String): IdentityState = withContext(Dispatchers.IO) {
        val data = request("POST", null, JSONObject().put("email", email).put("password", password).toString()).getJSONObject("data")
        CredentialVault(appContext).save(data.getJSONObject("session").getString("credential"))
        state(data.getJSONObject("user"))
    }

    suspend fun loginWithPasskey(activity: Activity): IdentityState {
        require(isConfigured) { "API HTTPS belum dikonfigurasi." }
        val manager = CredentialManager.create(activity)
        val optionsResponse = withContext(Dispatchers.IO) {
            passkeyRequest(JSONObject().put("action", "options").toString())
        }
        val options = optionsResponse.getJSONObject("data").getJSONObject("options")
        val request = GetCredentialRequest(
            credentialOptions = listOf(GetPublicKeyCredentialOption(requestJson = options.toString()))
        )
        val credential = manager.getCredential(context = activity, request = request).credential
        require(credential is PublicKeyCredential) { "Penyedia kredensial tidak mengembalikan passkey." }
        val verifyBody = JSONObject()
            .put("action", "verify")
            .put("challengeId", optionsResponse.getJSONObject("data").getString("challengeId"))
            .put("credential", JSONObject(credential.authenticationResponseJson))
        val result = withContext(Dispatchers.IO) { passkeyRequest(verifyBody.toString()) }
        val data = result.getJSONObject("data")
        CredentialVault(appContext).save(data.getJSONObject("session").getString("credential"))
        return state(data.getJSONObject("user"))
    }

    suspend fun registerPasskey(activity: Activity) {
        require(isConfigured) { "API HTTPS belum dikonfigurasi." }
        val sessionCredential = CredentialVault(appContext).load()
            ?: throw IllegalStateException("Sesi harus aktif untuk mendaftarkan passkey.")
        val manager = CredentialManager.create(activity)
        val optionsResponse = withContext(Dispatchers.IO) {
            passkeyRequest(JSONObject().put("action", "register-options").toString(), sessionCredential)
        }
        val data = optionsResponse.getJSONObject("data")
        val request = CreatePublicKeyCredentialRequest(
            requestJson = data.getJSONObject("options").toString()
        )
        val created = manager.createCredential(context = activity, request = request)
        require(created is CreatePublicKeyCredentialResponse) { "Penyedia kredensial tidak mengembalikan passkey." }
        val verifyBody = JSONObject()
            .put("action", "register-verify")
            .put("challengeId", data.getString("challengeId"))
            .put("credential", JSONObject(created.registrationResponseJson))
        withContext(Dispatchers.IO) { passkeyRequest(verifyBody.toString(), sessionCredential) }
    }

    private fun passkeyRequest(body: String, sessionCredential: String? = null): JSONObject {
        val connection = (URL(baseUrl.trimEnd('/') + "/api/v1/native/passkey").openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 10_000
            readTimeout = 20_000
            doOutput = true
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Content-Type", "application/json")
            sessionCredential?.let { setRequestProperty("Authorization", "Bearer $it") }
        }
        try {
            connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val json = JSONObject(stream?.bufferedReader()?.use { it.readText() } ?: "{}")
            check(status in 200..299 && json.optBoolean("ok")) { "Autentikasi passkey gagal." }
            return json
        } finally { connection.disconnect() }
    }

    suspend fun restoreSession(): IdentityState = withContext(Dispatchers.IO) {
        if (!baseUrl.startsWith("https://")) return@withContext IdentityState.Guest
        val vault = CredentialVault(appContext)
        val credential = vault.load() ?: return@withContext IdentityState.Guest
        try { state(request("GET", credential, null).getJSONObject("data").getJSONObject("user")) }
        catch (_: Exception) { vault.clear(); IdentityState.Guest }
    }

    suspend fun logout(): IdentityState = withContext(Dispatchers.IO) {
        val vault = CredentialVault(appContext)
        try { vault.load()?.let { request("DELETE", it, null) } }
        finally { vault.clear() }
        IdentityState.Guest
    }

    private fun state(user: JSONObject) = IdentityState.SignedIn(
        NativeUser(user.getString("id"), user.optString("email").takeIf { it.isNotBlank() && it != "null" })
    )

    private fun request(method: String, credential: String?, body: String?): JSONObject {
        require(baseUrl.startsWith("https://")) { "API HTTPS belum dikonfigurasi." }
        val connection = (URL(baseUrl.trimEnd('/') + "/api/v1/native/session").openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 10_000
            readTimeout = 15_000
            setRequestProperty("Accept", "application/json")
            credential?.let { setRequestProperty("Authorization", "Bearer $it") }
            if (body != null) { doOutput = true; setRequestProperty("Content-Type", "application/json") }
        }
        try {
            if (body != null) connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val json = JSONObject(stream?.bufferedReader()?.use { it.readText() } ?: "{}")
            check(status in 200..299 && json.optBoolean("ok")) { "Permintaan identitas gagal." }
            return json
        } finally { connection.disconnect() }
    }
}

internal class CredentialVault(context: Context) {
    private val prefs = context.getSharedPreferences("native_identity", Context.MODE_PRIVATE)
    fun save(value: String) {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key())
        val encrypted = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
        val packed = ByteBuffer.allocate(4 + cipher.iv.size + encrypted.size).putInt(cipher.iv.size).put(cipher.iv).put(encrypted).array()
        check(prefs.edit().putString("credential", Base64.encodeToString(packed, Base64.NO_WRAP)).commit())
    }
    fun load(): String? {
        val encoded = prefs.getString("credential", null) ?: return null
        return try {
            val packed = ByteBuffer.wrap(Base64.decode(encoded, Base64.NO_WRAP))
            val size = packed.int
            require(size in 12..16 && packed.remaining() > size)
            val iv = ByteArray(size).also(packed::get)
            val encrypted = ByteArray(packed.remaining()).also(packed::get)
            Cipher.getInstance("AES/GCM/NoPadding").run {
                init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, iv))
                String(doFinal(encrypted), Charsets.UTF_8)
            }
        } catch (_: Exception) { clear(); null }
    }
    fun clear() { prefs.edit().remove("credential").commit() }
    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
            init(KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true).build())
            generateKey()
        }
    }
    private companion object { const val KEY_ALIAS = "renaissance.native.identity.v1" }
}
