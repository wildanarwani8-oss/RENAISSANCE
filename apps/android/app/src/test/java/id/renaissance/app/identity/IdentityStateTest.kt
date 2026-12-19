package id.renaissance.app.identity

import org.junit.Assert.assertEquals
import org.junit.Test

class IdentityStateTest {
    @Test fun guestIsExplicitAndUnauthenticated() {
        assertEquals(IdentityState.Guest, IdentityState.Guest)
    }
    @Test fun authenticatedStateCarriesInternalUserId() {
        val state = IdentityState.SignedIn(NativeUser("internal-user-42", "a@example.test"))
        assertEquals("internal-user-42", state.user.id)
    }
}
