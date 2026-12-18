package id.renaissance.app.navigation

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RouteRegistryTest {
    @Test fun exposesExactlyFivePrimaryRoutesInApprovedOrder() {
        assertEquals(
            listOf("home", "academy", "ainun", "studio", "personal"),
            RouteRegistry.primary.map { it.value }
        )
    }

    @Test fun registersAllApprovedSupportingRoutes() {
        val expected = setOf(
            "home.command_center",
            "academy.teacher_workspace",
            "academy.virtual_classroom",
            "academy.wisdom_library",
            "ainun.integration_hub",
            "ainun.notifications_approvals",
            "personal.safety_recovery",
            "studio.faber_labs",
            "studio.living_world",
            "studio.production",
            "personal.profile",
            "personal.preferences"
        )
        assertEquals(expected, RouteRegistry.supporting.map { it.value }.toSet())
    }

    @Test fun routeIdsAreUniqueAndResolvable() {
        assertEquals(RouteRegistry.all.size, RouteRegistry.all.map { it.value }.toSet().size)
        RouteRegistry.all.forEach { assertNotNull(RouteRegistry.find(it.value)) }
        assertNull(RouteRegistry.find("unknown.route"))
    }

    @Test fun safetyRecoveryRemainsPlatformOwned() {
        assertTrue(RouteRegistry.isPlatformSecurityOwned("personal.safety_recovery"))
    }
}
