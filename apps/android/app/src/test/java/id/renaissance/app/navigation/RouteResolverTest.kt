package id.renaissance.app.navigation

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class RouteResolverTest {
    @Test
    fun resolvesPrimaryRouteToItself() {
        val result = RouteResolver.resolve("academy", RouteOwner.LIA)
        assertEquals(
            RouteResolution.Allowed(RouteId.ACADEMY, RouteId.ACADEMY),
            result
        )
    }

    @Test
    fun resolvesSupportingRouteToItsPrimaryParent() {
        val result = RouteResolver.resolve(
            "academy.wisdom_library",
            RouteOwner.MIA
        )
        assertEquals(
            RouteResolution.Allowed(
                RouteId.ACADEMY_WISDOM_LIBRARY,
                RouteId.ACADEMY
            ),
            result
        )
    }

    @Test
    fun rejectsUnknownRoute() {
        assertEquals(
            RouteResolution.NotFound,
            RouteResolver.resolve("academy.unknown", RouteOwner.LIA)
        )
    }

    @Test
    fun keepsSafetyRecoveryPlatformOwned() {
        val denied = RouteResolver.resolve(
            "personal.safety_recovery",
            RouteOwner.MIA
        )
        assertTrue(denied is RouteResolution.Denied)

        assertEquals(
            RouteResolution.Allowed(
                RouteId.PERSONAL_SAFETY_RECOVERY,
                RouteId.PERSONAL
            ),
            RouteResolver.resolve(
                "personal.safety_recovery",
                RouteOwner.PLATFORM
            )
        )
    }
}
