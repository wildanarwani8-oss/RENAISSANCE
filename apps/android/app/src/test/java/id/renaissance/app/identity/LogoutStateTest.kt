package id.renaissance.app.identity

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LogoutStateTest {
    @Test fun localSignOutImmediatelyEntersPendingState() {
        val state = LogoutState().signOutLocally(1_000)
        assertEquals(LogoutStatus.REVOCATION_PENDING, state.status)
        assertTrue(state.mayRetryInForeground(1_001))
    }

    @Test fun serverRevocationRequiresExplicitConfirmation() {
        val pending = LogoutState().signOutLocally(1_000)
        assertEquals(LogoutStatus.REVOCATION_PENDING, pending.status)
        assertEquals(LogoutStatus.SERVER_REVOKED, pending.confirmServerRevocation().status)
    }

    @Test fun pendingRevocationExpiresAfterTwentyFourHours() {
        val pending = LogoutState().signOutLocally(1_000)
        assertTrue(pending.mayRetryInForeground(1_000 + LogoutState.MAX_PENDING_REVOCATION_MILLIS))
        assertFalse(pending.mayRetryInForeground(1_001 + LogoutState.MAX_PENDING_REVOCATION_MILLIS))
    }

    @Test fun failedRevocationDoesNotPretendServerLogoutSucceeded() {
        val failed = LogoutState().signOutLocally(1_000).markRevocationFailed(2_000)
        assertEquals(LogoutStatus.REVOCATION_FAILED, failed.status)
        assertTrue(failed.mayRetryInForeground(2_001))
    }

    @Test fun serverRevokedStateCannotBeRetried() {
        val revoked = LogoutState().signOutLocally(1_000).confirmServerRevocation()
        assertFalse(revoked.mayRetryInForeground(1_001))
    }
}
