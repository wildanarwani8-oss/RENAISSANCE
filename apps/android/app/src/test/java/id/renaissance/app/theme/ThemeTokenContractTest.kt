package id.renaissance.app.theme

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.max
import kotlin.math.min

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
                theme.textSecondary, theme.accent, theme.accentOn, theme.tertiary, theme.border,
                theme.focus, theme.success, theme.warning, theme.danger).forEach { assertTrue(it.startsWith("#")) }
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

    @Test fun textAndInteractiveBoundariesMeetContrastThresholds() {
        ThemeTokenContracts.all.forEach { theme ->
            assertTrue("Primary text contrast failed for ${theme.id}",
                contrast(theme.textPrimary, theme.canvas) >= 4.5)
            assertTrue("Secondary text contrast failed for ${theme.id}",
                contrast(theme.textSecondary, theme.surface) >= 4.5)
            assertTrue("Accent contrast failed for ${theme.id}",
                contrast(theme.accent, theme.accentOn) >= 4.5)
            assertTrue("Boundary contrast failed for ${theme.id}",
                contrast(theme.border, theme.canvas) >= 3.0)
        }
    }

    private fun contrast(first: String, second: String): Double {
        val a = luminance(first)
        val b = luminance(second)
        return (max(a, b) + 0.05) / (min(a, b) + 0.05)
    }

    private fun luminance(hex: String): Double {
        val channels = hex.removePrefix("#").chunked(2).map { it.toInt(16) / 255.0 }
        val linear = channels.map { value ->
            if (value <= 0.04045) value / 12.92 else Math.pow((value + 0.055) / 1.055, 2.4)
        }
        return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
    }
}
