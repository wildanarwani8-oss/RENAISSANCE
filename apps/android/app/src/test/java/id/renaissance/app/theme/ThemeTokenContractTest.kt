package id.renaissance.app.theme

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ThemeTokenContractTest {
    @Test fun exposesApprovedCanonicalThemeIds() {
        assertEquals(
            setOf("imperial_command", "renaissance_cosmic", "neo_classical"),
            ThemeTokenContracts.all.map { it.id }.toSet()
        )
    }

    @Test fun everyThemeHasCompleteSemanticAndScaleTokens() {
        ThemeTokenContracts.all.forEach { theme ->
            listOf(theme.canvas, theme.surface, theme.surfaceElevated, theme.textPrimary,
                theme.textSecondary, theme.accent, theme.accentOn, theme.border, theme.focus,
                theme.success, theme.warning, theme.danger).forEach { assertTrue(it.startsWith("#")) }
            assertTrue(theme.typographyScale.isNotEmpty())
            assertTrue(theme.spacingScaleDp.isNotEmpty())
            assertTrue(theme.shapeRadiusDp.isNotEmpty())
            assertTrue(theme.elevationDp.isNotEmpty())
            assertTrue(theme.motionDurationMs.isNotEmpty())
        }
    }

    @Test fun themeLookupUsesCanonicalIds() {
        assertNotNull(ThemeTokenContracts.find("renaissance_cosmic"))
        assertEquals(null, ThemeTokenContracts.find("renaissance_cosmic_intelligence"))
    }
}
