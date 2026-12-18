package id.renaissance.app.theme

data class ThemeTokenContract(
    val id: String,
    val canvas: String,
    val surface: String,
    val surfaceElevated: String,
    val textPrimary: String,
    val textSecondary: String,
    val accent: String,
    val accentOn: String,
    val tertiary: String,
    val border: String,
    val focus: String,
    val success: String,
    val warning: String,
    val danger: String,
    val typographyScale: List<Float>,
    val spacingScaleDp: List<Int>,
    val shapeRadiusDp: List<Int>,
    val elevationDp: List<Int>,
    val motionDurationMs: List<Int>
)

object ThemeTokenContracts {
    val all = listOf(
        ThemeTokenContract(
            id = "imperial_command",
            canvas = "#101A2B", surface = "#1B2A40", surfaceElevated = "#26374D",
            textPrimary = "#F7F2E8", textSecondary = "#C9D2E0",
            accent = "#F2C66D", accentOn = "#101A2B", tertiary = "#C58B57", border = "#718099",
            focus = "#F2C66D", success = "#4F9D79", warning = "#E8B45B", danger = "#D96C6C",
            typographyScale = listOf(12f, 14f, 16f, 20f, 24f, 32f),
            spacingScaleDp = listOf(4, 8, 12, 16, 24, 32, 48),
            shapeRadiusDp = listOf(4, 8, 12, 20, 28),
            elevationDp = listOf(0, 1, 3, 6, 12),
            motionDurationMs = listOf(0, 120, 200, 300)
        ),
        ThemeTokenContract(
            id = "renaissance_cosmic",
            canvas = "#0D1028", surface = "#191F43", surfaceElevated = "#242B55",
            textPrimary = "#F4F6FF", textSecondary = "#C5CBE0",
            accent = "#67DDF2", accentOn = "#0D1028", tertiary = "#A78BFA", border = "#6F7F96",
            focus = "#67DDF2", success = "#62C69A", warning = "#E8B45B", danger = "#E87979",
            typographyScale = listOf(12f, 14f, 16f, 20f, 24f, 32f),
            spacingScaleDp = listOf(4, 8, 12, 16, 24, 32, 48),
            shapeRadiusDp = listOf(4, 8, 12, 20, 28),
            elevationDp = listOf(0, 1, 3, 6, 12),
            motionDurationMs = listOf(0, 120, 200, 300)
        ),
        ThemeTokenContract(
            id = "neo_classical",
            canvas = "#F5F0E6", surface = "#E9E0CF", surfaceElevated = "#DED3C0",
            textPrimary = "#24251F", textSecondary = "#57594F",
            accent = "#24533F", accentOn = "#F5F0E6", tertiary = "#8C5B3F", border = "#94866F",
            focus = "#24533F", success = "#357A55", warning = "#A56A24", danger = "#A83F3F",
            typographyScale = listOf(12f, 14f, 16f, 20f, 24f, 32f),
            spacingScaleDp = listOf(4, 8, 12, 16, 24, 32, 48),
            shapeRadiusDp = listOf(4, 8, 12, 20, 28),
            elevationDp = listOf(0, 1, 3, 6, 12),
            motionDurationMs = listOf(0, 120, 200, 300)
        )
    )

    fun find(id: String): ThemeTokenContract? = all.firstOrNull { it.id == id }
}
