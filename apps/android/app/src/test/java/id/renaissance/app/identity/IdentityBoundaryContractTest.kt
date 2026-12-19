package id.renaissance.app.identity

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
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

    @Test fun unknownAssuranceValuesFailClosed() {
        assertEquals(IdentityAssuranceLevel.HIGH, IdentityAssuranceLevel.requireKnown(" HIGH "))
        assertThrows(IllegalArgumentException::class.java) {
            IdentityAssuranceLevel.requireKnown("administrator")
        }
        assertThrows(IllegalArgumentException::class.java) {
            IdentityAssuranceLevel.requireKnown(null)
        }
    }

    @Test fun highAssuranceRequiresVerifiedMfa() {
        val highWithoutMfa = identity.copy(assuranceLevel = IdentityAssuranceLevel.HIGH, mfaVerified = false)
        val highWithMfa = highWithoutMfa.copy(mfaVerified = true)
        assertFalse(highWithoutMfa.hasRequiredAssurance(IdentityAssuranceLevel.HIGH))
        assertTrue(highWithMfa.hasRequiredAssurance(IdentityAssuranceLevel.HIGH))
        assertTrue(identity.hasRequiredAssurance(IdentityAssuranceLevel.STANDARD))
    }

    @Test fun clockSkewIsInclusiveAtPlusOrMinusSixtySeconds() {
        assertEquals(60L, IdentityClockPolicy.MAX_ASSERTION_CLOCK_SKEW_SECONDS)
        assertTrue(IdentityClockPolicy.isWithinAllowedSkew(940, 1_000))
        assertTrue(IdentityClockPolicy.isWithinAllowedSkew(1_060, 1_000))
        assertFalse(IdentityClockPolicy.isWithinAllowedSkew(939, 1_000))
        assertFalse(IdentityClockPolicy.isWithinAllowedSkew(1_061, 1_000))
    }

    @Test fun invalidClockValuesFailClosed() {
        assertFalse(IdentityClockPolicy.isWithinAllowedSkew(0, 1_000))
        assertFalse(IdentityClockPolicy.isWithinAllowedSkew(1_000, 0))
        assertFalse(IdentityClockPolicy.isWithinAllowedSkew(1_000, 1_000, -1))
    }

    @Test fun allRemoteIdentityCapabilitiesRemainDisabled() {
        assertFalse(IdentityBoundaryPolicy.REMOTE_LOGIN_ENABLED)
        assertFalse(IdentityBoundaryPolicy.TOKEN_STORAGE_ENABLED)
        assertFalse(IdentityBoundaryPolicy.SESSION_REFRESH_ENABLED)
        assertFalse(IdentityBoundaryPolicy.REMOTE_PRINCIPAL_PERSISTENCE_ENABLED)
        assertFalse(IdentityBoundaryPolicy.CROSS_DEVICE_SYNC_ENABLED)
    }

    @Test fun disabledCapabilitiesRejectActivationPaths() {
        assertThrows(IllegalStateException::class.java) {
            IdentityBoundaryPolicy.requireRemoteLoginEnabled()
        }
        assertThrows(IllegalStateException::class.java) {
            IdentityBoundaryPolicy.requireTokenStorageEnabled()
        }
        assertThrows(IllegalStateException::class.java) {
            IdentityBoundaryPolicy.requireSessionRefreshEnabled()
        }
    }

    @Test fun webAndMobileSessionRoutesAreBlocked() {
        listOf(
            "/api/v1/session",
            "/api/v1/session?refresh=true",
            "/api/v1/session/",
            "/api/v1/mobile/session",
            "/api/v1/mobile/session?refresh=true",
            "/api/v1/mobile/session/",
        ).forEach { assertTrue(IdentityBoundaryPolicy.isSessionEndpointBlocked(it)) }

        assertFalse(IdentityBoundaryPolicy.isSessionEndpointBlocked("/api/v1/health"))
        assertFalse(IdentityBoundaryPolicy.isSessionEndpointBlocked("/api/v1/learning/progress"))
    }
}
