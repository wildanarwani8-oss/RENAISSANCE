package id.renaissance.app

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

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

enum class ThemePreset(
    val id: String,
    val title: String,
    val description: String,
    val tokens: ThemeTokens,
    val isLight: Boolean
) {
    IMPERIAL_COMMAND_CENTER(
        id = "imperial_command",
        title = "Imperial Command Center",
        description = "Navy, emas, dan ivory untuk ruang kendali yang tegas dan strategis.",
        tokens = ThemeTokens(
            background = Color(0xFF101A2B),
            surface = Color(0xFF1B2A40),
            primary = Color(0xFFF2C66D),
            secondary = Color(0xFFC9D2E0),
            onBackground = Color(0xFFF7F2E8),
            outline = Color(0xFF46546A),
            surfaceVariant = Color(0xFF26374D),
            onSurfaceVariant = Color(0xFFC9D2E0),
            tertiary = Color(0xFFC58B57)
        ),
        isLight = false
    ),
    RENAISSANCE_COSMIC_INTELLIGENCE(
        id = "renaissance_cosmic",
        title = "Renaissance Cosmic Intelligence",
        description = "Indigo kosmik dengan aksen cyan dan violet. Tema awal Renaissance.",
        tokens = ThemeTokens(
            background = Color(0xFF0D1028),
            surface = Color(0xFF191F43),
            primary = Color(0xFF67DDF2),
            secondary = Color(0xFFC5CBE0),
            onBackground = Color(0xFFF4F6FF),
            outline = Color(0xFF414A75),
            surfaceVariant = Color(0xFF242B55),
            onSurfaceVariant = Color(0xFFC5CBE0),
            tertiary = Color(0xFFA78BFA)
        ),
        isLight = false
    ),
    NEO_CLASSICAL_DIGITAL_ACADEMY(
        id = "neo_classical",
        title = "Neo-Classical Digital Academy",
        description = "Ivory, forest green, dan bronze untuk suasana akademik yang tenang.",
        tokens = ThemeTokens(
            background = Color(0xFFF5F0E6),
            surface = Color(0xFFE9E0CF),
            primary = Color(0xFF24533F),
            secondary = Color(0xFF57594F),
            onBackground = Color(0xFF24251F),
            outline = Color(0xFFC8BDA9),
            surfaceVariant = Color(0xFFDED3C0),
            onSurfaceVariant = Color(0xFF57594F),
            tertiary = Color(0xFF8C5B3F)
        ),
        isLight = true
    );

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

        fun isLegacyId(id: String?): Boolean = id != null && legacyIds.containsKey(id)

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
