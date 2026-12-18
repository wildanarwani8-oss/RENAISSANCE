package id.renaissance.app.network
import java.net.URI

/** Validated non-secret API origin. Empty configuration disables remote calls. */
data class ApiEnvironment private constructor(val baseUrl: String) {
    fun endpoint(path: String): String {
        require(path.startsWith("/") && !path.startsWith("//")) { "API path must remain on the configured origin" }
        require('?' !in path && '#' !in path) { "API path must not contain a query or fragment" }
        return baseUrl + path
    }
    companion object {
        fun from(rawBaseUrl: String?): ApiEnvironment? {
            val candidate = rawBaseUrl?.trim()?.trimEnd('/') ?: return null
            if (candidate.isEmpty()) return null
            val uri = URI(candidate)
            require(uri.isAbsolute && uri.scheme.equals("https", ignoreCase = true)) { "API base URL must use HTTPS" }
            require(!uri.host.isNullOrBlank() && uri.rawUserInfo == null) { "API base URL must contain a host and no embedded credentials" }
            require(uri.rawQuery == null && uri.rawFragment == null) { "API base URL must not contain a query or fragment" }
            return ApiEnvironment(candidate)
        }
    }
}
