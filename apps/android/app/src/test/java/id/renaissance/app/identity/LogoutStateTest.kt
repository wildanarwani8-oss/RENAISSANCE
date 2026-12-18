package id.renaissance.app.identity

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.assertThrows
import org.junit.Test

class LogoutStateTest {
    @Test fun localSignOutIsImmediateAndDoesNotClaimServerRevocation() {
        val state = LogoutState().signOutLocally(1_000)
        assertEquals(LogoutStatus.LOCAL_SIGNED_OUT, state.status)
        assertEquals(1_000L, state.localSignedOutAtEpochMillis)
        assertEquals(null, state.revocationRequestedAtEpochMillis)
        assertFalse(state.mayRetryInForeground(1_001))
        assertEquals(state, state.signOutLocally(2_000))
    }

    @Test fun serverRevocationMustBeExplicitlyQueuedAndConfirmed() {
        val local = LogoutState().signOutLocally(1_000)
        val pending = local.queueServerRevocation(1_100)
        assertEquals(LogoutStatus.REVOCATION_PENDING, pending.status)
        assertTrue(pending.mayRetryInForeground(1_101))
        assertEquals(LogoutStatus.SERVER_REVOKED, pending.confirmServerRevocation().status)
    }

    @Test fun pendingRevocationExpiresAfterTwentyFourHours() {
        val pending = LogoutState().signOutLocally(1_000).queueServerRevocation(1_000)
        assertTrue(pending.mayRetryInForeground(1_000 + LogoutState.MAX_PENDING_REVOCATION_MILLIS))
        assertFalse(pending.mayRetryInForeground(1_001 + LogoutState.MAX_PENDING_REVOCATION_MILLIS))
    }

    @Test fun failedRevocationDoesNotPretendServerLogoutSucceeded() {
        val failed = LogoutState().signOutLocally(1_000)
            .queueServerRevocation(1_100)
            .markRevocationFailed(2_000)
        assertEquals(LogoutStatus.REVOCATION_FAILED, failed.status)
        assertTrue(failed.mayRetryInForeground(2_001))
        assertEquals(LogoutStatus.REVOCATION_PENDING, failed.queueServerRevocation(2_100).status)
    }

    @Test fun serverRevokedStateCannotBeRetried() {
        val revoked = LogoutState().signOutLocally(1_000)
            .queueServerRevocation(1_100)
            .confirmServerRevocation()
        assertFalse(revoked.mayRetryInForeground(1_101))
    }

    @Test fun revocationCannotBeQueuedBeforeLocalSignOutOrAfterItsWindow() {
        assertThrows(IllegalStateException::class.java) {
            LogoutState().queueServerRevocation(1_000)
        }
        val expired = LogoutState().signOutLocally(1_000).queueServerRevocation(1_000)
            .markRevocationFailed(2_000)
        assertThrows(IllegalStateException::class.java) {
            expired.queueServerRevocation(1_001 + LogoutState.MAX_PENDING_REVOCATION_MILLIS)
        }
    }
}
