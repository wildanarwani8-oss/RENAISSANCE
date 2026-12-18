package id.renaissance.app.identity
import id.renaissance.app.network.ApiEnvironment
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

data class MobileAccount(val id: String, val email: String?)
class MobileIdentityClient(private val environment: ApiEnvironment, private val tokenStore: SecureTokenStore) {
    suspend fun signIn(email: String, password: String): MobileAccount = withContext(Dispatchers.IO) {
        val data = request("POST", JSONObject().put("action","sign_in").put("email",email.trim()).put("password",password), null)
        tokenStore.save(data.getString("access_token"), data.getString("refresh_token"))
        val user=data.getJSONObject("user"); MobileAccount(user.getString("id"),user.optString("email").takeIf(String::isNotBlank))
    }
    suspend fun currentSession(): MobileAccount = withContext(Dispatchers.IO) {
        val tokens=tokenStore.read() ?: throw IOException("Belum masuk.")
        val data = try { request("GET", null, tokens.first) }
        catch (error: ApiHttpException) {
            if (error.status != 401) throw error
            val refreshed = request("POST", JSONObject().put("action", "refresh").put("refreshToken", tokens.second), null)
            tokenStore.save(refreshed.getString("access_token"), refreshed.getString("refresh_token"))
            request("GET", null, refreshed.getString("access_token"))
        }
        val user=data.getJSONObject("user")
        MobileAccount(user.getString("id"),user.optString("email").takeIf(String::isNotBlank))
    }
    suspend fun signOut() = withContext(Dispatchers.IO) {
        val tokens=tokenStore.read()
        try { if(tokens!=null) request("POST",JSONObject().put("action","sign_out"),tokens.first) }
        finally { tokenStore.clear() }
    }
    private fun request(method:String, body:JSONObject?, bearer:String?):JSONObject {
        var connection:HttpURLConnection?=null
        try {
            connection=URL(environment.endpoint("/api/v1/mobile/session")).openConnection() as HttpURLConnection
            connection.requestMethod=method; connection.connectTimeout=7000; connection.readTimeout=9000
            connection.useCaches=false; connection.instanceFollowRedirects=false
            connection.setRequestProperty("Accept","application/json")
            if(body!=null){ connection.doOutput=true; connection.setRequestProperty("Content-Type","application/json; charset=utf-8") }
            if(!bearer.isNullOrBlank()) connection.setRequestProperty("Authorization","Bearer $bearer")
            if(body!=null) connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val status=connection.responseCode; val stream=if(status in 200..299) connection.inputStream else connection.errorStream
            val bytes=stream?.use { input -> val out=ByteArrayOutputStream(); val buffer=ByteArray(4096); var total=0
                while(true){ val n=input.read(buffer); if(n<0) break; total+=n; require(total<=MAX_BYTES); out.write(buffer,0,n) }; out.toByteArray()
            } ?: throw IOException("Server tidak mengirim respons.")
            val root=JSONObject(bytes.toString(Charsets.UTF_8))
            if(status !in 200..299 || !root.optBoolean("ok")) throw ApiHttpException(status, root.optJSONObject("error")?.optString("message")?.takeIf(String::isNotBlank) ?: "Autentikasi gagal ($status).")
            return root.getJSONObject("data")
        } finally { connection?.disconnect() }
    }
    private class ApiHttpException(val status: Int, message: String) : IOException(message)
    private companion object { const val MAX_BYTES=128*1024 }
}
