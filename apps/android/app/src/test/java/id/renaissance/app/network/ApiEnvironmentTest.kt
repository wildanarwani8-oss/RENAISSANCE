package id.renaissance.app.network
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Test

class ApiEnvironmentTest {
    @Test fun blankBaseUrlDisablesRemoteConnectivity() {
        assertNull(ApiEnvironment.from(null)); assertNull(ApiEnvironment.from("")); assertNull(ApiEnvironment.from("   "))
    }
    @Test fun trimsWhitespaceAndTrailingSlash() {
        val env = ApiEnvironment.from("  https://api.example.com/  ")
        assertEquals("https://api.example.com", env?.baseUrl)
        assertEquals("https://api.example.com/api/v1/health", env?.endpoint("/api/v1/health"))
    }
    @Test fun rejectsHttpAndNonHttpsSchemes() {
        assertThrows(IllegalArgumentException::class.java) { ApiEnvironment.from("http://api.example.com") }
        assertThrows(IllegalArgumentException::class.java) { ApiEnvironment.from("file:///tmp/api") }
    }
    @Test fun rejectsCredentialsQueryAndFragment() {
        assertThrows(IllegalArgumentException::class.java) { ApiEnvironment.from("https://user:secret@api.example.com") }
        assertThrows(IllegalArgumentException::class.java) { ApiEnvironment.from("https://api.example.com?token=secret") }
        assertThrows(IllegalArgumentException::class.java) { ApiEnvironment.from("https://api.example.com#fragment") }
    }
    @Test fun endpointMustStayOnConfiguredOrigin() {
        val env = ApiEnvironment.from("https://api.example.com")!!
        assertThrows(IllegalArgumentException::class.java) { env.endpoint("//attacker.example/path") }
        assertThrows(IllegalArgumentException::class.java) { env.endpoint("/api/v1/health?token=secret") }
    }
}
