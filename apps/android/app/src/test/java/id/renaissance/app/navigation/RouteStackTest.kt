package id.renaissance.app.navigation

import org.junit.Assert.assertEquals
import org.junit.Test

class RouteStackTest {
    @Test
    fun primaryNavigationResetsSupportingRouteHistory() {
        assertEquals(
            listOf(RouteId.ACADEMY),
            RouteStack.navigate(listOf(RouteId.HOME, RouteId.HOME_COMMAND_CENTER), RouteId.ACADEMY)
        )
    }

    @Test
    fun navigatingToCurrentSupportingRouteDoesNotDuplicateIt() {
        val stack = listOf(RouteId.HOME, RouteId.HOME_COMMAND_CENTER)
        assertEquals(stack, RouteStack.navigate(stack, RouteId.HOME_COMMAND_CENTER))
    }

    @Test
    fun navigatingToEarlierSupportingRouteReturnsToExistingEntry() {
        val stack = listOf(RouteId.HOME, RouteId.HOME_COMMAND_CENTER, RouteId.ACADEMY)
        assertEquals(
            listOf(RouteId.HOME, RouteId.HOME_COMMAND_CENTER),
            RouteStack.navigate(stack, RouteId.HOME_COMMAND_CENTER)
        )
    }

    @Test
    fun backReturnsToPreviousRouteAndNeverEmptiesStack() {
        assertEquals(listOf(RouteId.HOME), RouteStack.back(listOf(RouteId.HOME, RouteId.HOME_COMMAND_CENTER)))
        assertEquals(listOf(RouteId.HOME), RouteStack.back(listOf(RouteId.HOME)))
    }
}
