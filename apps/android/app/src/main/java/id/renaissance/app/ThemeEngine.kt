package id.renaissance.app

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import id.renaissance.app.theme.ThemeTokenContract
import id.renaissance.app.theme.ThemeTokenContracts

data class ThemeTokens(
    val background: Color,
    val surface: Color,
    val primary: Color,
    val secondary: Color,
    val onBackground: Color,
    val outline: Color,
    val surfaceVariant: Color,
    val onSurfaceVariant: Color,
    val tertiary: Color
)

private fun String.toThemeColor(): Color = Color(android.graphics.Color.parseColor(this))

private fun ThemeTokenContract.toThemeTokens() = ThemeTokens(
    background = canvas.toThemeColor(),
    surface = surface.toThemeColor(),
    primary = accent.toThemeColor(),
    secondary = textSecondary.toThemeColor(),
    onBackground = textPrimary.toThemeColor(),
    outline = border.toThemeColor(),
    surfaceVariant = surfaceElevated.toThemeColor(),
    onSurfaceVariant = textSecondary.toThemeColor(),
    tertiary = tertiary.toThemeColor()
)

enum class ThemePreset(
    val id: String,
    val title: String,
    val description: String,
    val titleResId: Int,
    val descriptionResId: Int,
    val isLight: Boolean
) {
    IMPERIAL_COMMAND_CENTER(
        id = "imperial_command",
        title = "Imperial Command Center",
        description = "Navy, emas, dan ivory untuk ruang kendali yang tegas dan strategis.",
        titleResId = R.string.theme_imperial_title,
        descriptionResId = R.string.theme_imperial_description,
        isLight = false
    ),
    RENAISSANCE_COSMIC_INTELLIGENCE(
        id = "renaissance_cosmic",
        title = "Renaissance Cosmic Intelligence",
        description = "Indigo kosmik dengan aksen cyan dan violet. Tema awal Renaissance.",
        titleResId = R.string.theme_cosmic_title,
        descriptionResId = R.string.theme_cosmic_description,
        isLight = false
    ),
    NEO_CLASSICAL_DIGITAL_ACADEMY(
        id = "neo_classical",
        title = "Neo-Classical Digital Academy",
        description = "Ivory, forest green, dan bronze untuk suasana akademik yang tenang.",
        titleResId = R.string.theme_classical_title,
        descriptionResId = R.string.theme_classical_description,
        isLight = true
    );

    val tokens: ThemeTokens
        get() = requireNotNull(ThemeTokenContracts.find(id)) {
            "Missing semantic theme token contract: $id"
        }.toThemeTokens()

    companion object {
        val default: ThemePreset = RENAISSANCE_COSMIC_INTELLIGENCE

        private val legacyIds = mapOf(
            "imperial_command_center" to "imperial_command",
            "renaissance_cosmic_intelligence" to "renaissance_cosmic",
            "neo_classical_digital_academy" to "neo_classical"
        )

        fun canonicalIdFor(id: String?): String? {
            if (id == null) return null
            return entries.firstOrNull { it.id == id }?.id ?: legacyIds[id]
        }

        fun fromId(id: String): ThemePreset =
            entries.firstOrNull { it.id == canonicalIdFor(id) } ?: default
    }
}

@Composable
fun RenaissanceTheme(
    preset: ThemePreset,
    content: @Composable () -> Unit
) {
    val tokens = preset.tokens
    val scheme = if (preset.isLight) {
        lightColorScheme(
            primary = tokens.primary,
            onPrimary = tokens.background,
            secondary = tokens.secondary,
            onSecondary = tokens.onBackground,
            secondaryContainer = tokens.surfaceVariant,
            onSecondaryContainer = tokens.onBackground,
            tertiary = tokens.tertiary,
            background = tokens.background,
            onBackground = tokens.onBackground,
            surface = tokens.surface,
            onSurface = tokens.onBackground,
            surfaceVariant = tokens.surfaceVariant,
            onSurfaceVariant = tokens.onSurfaceVariant,
            outline = tokens.outline
        )
    } else {
        darkColorScheme(
            primary = tokens.primary,
            onPrimary = tokens.background,
            secondary = tokens.secondary,
            onSecondary = tokens.background,
            secondaryContainer = tokens.surfaceVariant,
            onSecondaryContainer = tokens.onBackground,
            tertiary = tokens.tertiary,
            background = tokens.background,
            onBackground = tokens.onBackground,
            surface = tokens.surface,
            onSurface = tokens.onBackground,
            surfaceVariant = tokens.surfaceVariant,
            onSurfaceVariant = tokens.onSurfaceVariant,
            outline = tokens.outline
        )
    }

    MaterialTheme(colorScheme = scheme, content = content)
}
