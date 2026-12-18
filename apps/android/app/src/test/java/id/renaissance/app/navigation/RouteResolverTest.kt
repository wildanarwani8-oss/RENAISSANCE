package id.renaissance.app.navigation

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class RouteResolverTest {
    @Test
    fun resolvesPrimaryRouteToItself() {
        assertEquals(
            RouteResolution.Resolved(RouteId.ACADEMY, RouteId.ACADEMY),
            RouteResolver.resolve("academy")
        )
    }

    @Test
    fun resolvesSupportingRouteToItsPrimaryParent() {
        assertEquals(
            RouteResolution.Resolved(
                RouteId.ACADEMY_WISDOM_LIBRARY,
                RouteId.ACADEMY
            ),
            RouteResolver.resolve("academy.wisdom_library")
        )
    }

    @Test
    fun homeCommandCenterIsReachableFromHomeNavigation() {
        assertEquals(
            RouteResolution.Resolved(RouteId.HOME_COMMAND_CENTER, RouteId.HOME),
            RouteResolver.resolve("home.command_center")
        )
    }

    @Test
    fun resolvesStudioProductionSupportingRoute() {
        assertEquals(
            RouteResolution.Resolved(RouteId.STUDIO_PRODUCTION, RouteId.STUDIO),
            RouteResolver.resolve("studio.production")
        )
    }

    @Test
    fun rejectsUnknownRoute() {
        assertEquals(RouteResolution.NotFound, RouteResolver.resolve("academy.unknown"))
    }

    @Test
    fun safetyRecoveryOwnershipRemainsPlatformMetadata() {
        val result = RouteResolver.resolve("personal.safety_recovery")
        assertTrue(result is RouteResolution.Resolved)
        assertEquals(RouteOwner.PLATFORM, (result as RouteResolution.Resolved).destination.owner)
    }
}
