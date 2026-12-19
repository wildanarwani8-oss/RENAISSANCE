package id.renaissance.app.network

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class ApiVersionCompatibilityTest {
    @Test fun acceptsMatchingSupportedVersion() {
        assertEquals("v1", requireSupportedApiVersion("v1", "v1"))
    }

    @Test fun acceptsCaseAndWhitespaceNormalization() {
        assertEquals("v1", requireSupportedApiVersion(" V1 ", "v1"))
    }

    @Test fun rejectsMissingHeader() {
        assertThrows(IllegalArgumentException::class.java) {
            requireSupportedApiVersion(null, "v1")
        }
    }

    @Test fun rejectsMissingMetadataVersion() {
        assertThrows(IllegalArgumentException::class.java) {
            requireSupportedApiVersion("v1", null)
        }
    }

    @Test fun rejectsUnknownHeaderVersion() {
        assertThrows(IllegalArgumentException::class.java) {
            requireSupportedApiVersion("v2", "v2")
        }
    }

    @Test fun rejectsUnknownMetadataVersion() {
        assertThrows(IllegalArgumentException::class.java) {
            requireSupportedApiVersion("v2", "v2")
        }
    }

    @Test fun rejectsHeaderMetadataMismatch() {
        assertThrows(IllegalArgumentException::class.java) {
            requireSupportedApiVersion("v1", "v2")
        }
    }
}
