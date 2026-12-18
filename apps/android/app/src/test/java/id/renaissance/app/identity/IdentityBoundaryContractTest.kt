package id.renaissance.app.identity

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class IdentityBoundaryContractTest {
    private val identity = VerifiedServerIdentityContract(
        subject = "user-123",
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

    @Test fun verifiedPrincipalMustMatchIdentitySubject() {
        assertEquals("user-123", VerifiedServerPrincipalContract("user-123", identity).principalId)
        assertThrows(IllegalArgumentException::class.java) {
            VerifiedServerPrincipalContract("another-user", identity)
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

    @Test fun androidCannotCallCurrentSessionEndpoint() {
        assertFalse(IdentityBoundaryPolicy.mayCallSessionEndpoint("/api/v1/session"))
        assertFalse(IdentityBoundaryPolicy.mayCallSessionEndpoint("/api/v1/session?refresh=true"))
        assertFalse(IdentityBoundaryPolicy.mayCallSessionEndpoint("/api/v1/health"))
    }
}
