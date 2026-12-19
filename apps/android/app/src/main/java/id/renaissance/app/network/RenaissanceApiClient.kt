package id.renaissance.app.network
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.SocketTimeoutException
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONException
import org.json.JSONObject

data class ApiHealthSnapshot(
    val service: String, val status: String, val version: String,
    val applicationCapability: String, val identityCapability: String,
    val dataCapability: String, val ainunCapability: String, val requestId: String?,
    val apiVersion: String
)
sealed interface ApiCallResult<out T> {
    data class Success<T>(val value: T) : ApiCallResult<T>
    data class Failure(val kind: Kind, val message: String, val httpStatus: Int? = null) : ApiCallResult<Nothing>
    enum class Kind { NOT_CONFIGURED, NETWORK, TIMEOUT, HTTP, INVALID_RESPONSE }
}

/** Read-only client. No auth, retry, upload, mutation, or provider-secret support. */
class RenaissanceApiClient(private val environment: ApiEnvironment?) {
    suspend fun getHealth(): ApiCallResult<ApiHealthSnapshot> = withContext(Dispatchers.IO) {
        if (environment == null) return@withContext ApiCallResult.Failure(
            ApiCallResult.Kind.NOT_CONFIGURED, "Renaissance API base URL is not configured."
        )
        var connection: HttpURLConnection? = null
        try {
            connection = URL(environment.endpoint("/api/v1/health")).openConnection() as HttpURLConnection
            connection.requestMethod = "GET"
            connection.connectTimeout = CONNECT_TIMEOUT_MS
            connection.readTimeout = READ_TIMEOUT_MS
            connection.useCaches = false
            connection.instanceFollowRedirects = false
            connection.setRequestProperty("Accept", "application/json")
            val statusCode = connection.responseCode
            val stream = if (statusCode in 200..299) connection.inputStream else connection.errorStream
            val payload = stream?.use { readBounded(it) } ?: return@withContext ApiCallResult.Failure(
                ApiCallResult.Kind.INVALID_RESPONSE, "API returned an empty response.", statusCode
            )
            if (statusCode !in 200..299) return@withContext ApiCallResult.Failure(
                ApiCallResult.Kind.HTTP, parseErrorMessage(payload), statusCode
            )
            ApiCallResult.Success(parseHealth(payload, connection.getHeaderField(API_VERSION_HEADER)))
        } catch (_: SocketTimeoutException) {
            ApiCallResult.Failure(ApiCallResult.Kind.TIMEOUT, "Renaissance API request timed out.")
        } catch (error: IOException) {
            ApiCallResult.Failure(ApiCallResult.Kind.NETWORK, error.message ?: "Unable to reach Renaissance API.")
        } catch (error: JSONException) {
            ApiCallResult.Failure(ApiCallResult.Kind.INVALID_RESPONSE, error.message ?: "Renaissance API response is invalid.")
        } catch (error: IllegalArgumentException) {
            ApiCallResult.Failure(ApiCallResult.Kind.INVALID_RESPONSE, error.message ?: "Renaissance API response is invalid.")
        } finally {
            connection?.disconnect()
        }
    }

    private fun parseHealth(payload: ByteArray, responseApiVersion: String?): ApiHealthSnapshot {
        val root = JSONObject(payload.toString(Charsets.UTF_8))
        require(root.optBoolean("ok")) { "API response did not indicate success." }
        val meta = root.getJSONObject("meta")
        val apiVersion = requireSupportedApiVersion(responseApiVersion, meta.optString("apiVersion", null))
        val data = root.getJSONObject("data")
        val capabilities = data.getJSONObject("capabilities")
        return ApiHealthSnapshot(
            service = data.getString("service"), status = data.getString("status"),
            version = data.getString("version"), applicationCapability = capabilities.getString("application"),
            identityCapability = capabilities.getString("identity"), dataCapability = capabilities.getString("data"),
            ainunCapability = capabilities.getString("ainunCore"),
            requestId = meta.optString("requestId").takeIf { it.isNotBlank() },
            apiVersion = apiVersion
        )
    }
    private fun parseErrorMessage(payload: ByteArray): String = try {
        JSONObject(payload.toString(Charsets.UTF_8)).optJSONObject("error")?.optString("message")
            ?.takeIf { it.isNotBlank() } ?: "Renaissance API returned an HTTP error."
    } catch (_: JSONException) { "Renaissance API returned an HTTP error." }

    private fun readBounded(input: java.io.InputStream): ByteArray {
        val output = ByteArrayOutputStream()
        val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
        var total = 0
        while (true) {
            val count = input.read(buffer)
            if (count < 0) break
            total += count
            require(total <= MAX_RESPONSE_BYTES) { "API response exceeded the allowed size." }
            output.write(buffer, 0, count)
        }
        return output.toByteArray()
    }
    private companion object {
        const val CONNECT_TIMEOUT_MS = 5_000
        const val READ_TIMEOUT_MS = 8_000
        const val MAX_RESPONSE_BYTES = 256 * 1024
    }
}

internal const val API_VERSION_HEADER = "X-API-Version"
private const val SUPPORTED_API_VERSION = "v1"

/** Both the HTTP header and JSON metadata must explicitly agree on a supported version. */
internal fun requireSupportedApiVersion(headerVersion: String?, metadataVersion: String?): String {
    val header = headerVersion?.trim()?.lowercase()
        ?: throw IllegalArgumentException("API version header is missing.")
    val metadata = metadataVersion?.trim()?.lowercase()
        ?: throw IllegalArgumentException("API metadata version is missing.")
    require(header == SUPPORTED_API_VERSION) { "Unsupported API version in response header." }
    require(metadata == SUPPORTED_API_VERSION) { "Unsupported API version in response metadata." }
    require(header == metadata) { "API version header and metadata do not match." }
    return header
}
