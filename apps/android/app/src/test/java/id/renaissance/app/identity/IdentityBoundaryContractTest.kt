package id.renaissance.app.identity

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.assertThrows
import org.junit.Test

class IdentityBoundaryContractTest {
    private val identity = VerifiedServerIdentityContract(
        subject = "external-subject-456",
        issuer = "https://identity.example.test",
        audience = "renaissance-api",
        issuedAtEpochSeconds = 1_800_000_000,
        expiresAtEpochSeconds = 1_800_003_600,
        assuranceLevel = IdentityAssuranceLevel.STANDARD,
        mfaVerified = false
    )

    @Test fun identityContractIsVersioned() {
        assertEquals("v1", IDENTITY_CONTRACT_VERSION)
    }

    @Test fun principalIdIsIndependentFromExternalIdentitySubject() {
        assertEquals(
            "internal-principal-123",
            VerifiedServerPrincipalContract("internal-principal-123", identity).principalId
        )
    }

    @Test fun principalContractRejectsBlankPrincipalId() {
        assertThrows(IllegalArgumentException::class.java) {
            VerifiedServerPrincipalContract(" ", identity)
        }
    }

    @Test fun identityContractRejectsMissingOrInvalidTrustMetadata() {
        assertThrows(IllegalArgumentException::class.java) {
            VerifiedServerIdentityContract("", "issuer", "audience", 10, 20, IdentityAssuranceLevel.LOW, false)
        }
        assertThrows(IllegalArgumentException::class.java) {
            VerifiedServerIdentityContract("subject", "issuer", "audience", 20, 20, IdentityAssuranceLevel.LOW, false)
        }
    }

    @Test fun remoteAuthenticationAndSyncRemainDisabled() {
        assertFalse(IdentityBoundaryPolicy.REMOTE_LOGIN_ENABLED)
        assertFalse(IdentityBoundaryPolicy.TOKEN_STORAGE_ENABLED)
        assertFalse(IdentityBoundaryPolicy.SESSION_REFRESH_ENABLED)
        assertFalse(IdentityBoundaryPolicy.REMOTE_PRINCIPAL_PERSISTENCE_ENABLED)
        assertFalse(IdentityBoundaryPolicy.CROSS_DEVICE_SYNC_ENABLED)
    }

    @Test fun onlyCurrentSessionRouteIsClassifiedAsBlocked() {
        assertTrue(IdentityBoundaryPolicy.isSessionEndpointBlocked("/api/v1/session"))
        assertTrue(IdentityBoundaryPolicy.isSessionEndpointBlocked("/api/v1/session?refresh=true"))
        assertTrue(IdentityBoundaryPolicy.isSessionEndpointBlocked("/api/v1/session/"))
        assertFalse(IdentityBoundaryPolicy.isSessionEndpointBlocked("/api/v1/health"))
        assertFalse(IdentityBoundaryPolicy.isSessionEndpointBlocked("/api/v1/learning/progress"))
    }
}
