package id.renaissance.app.locale

enum class LocaleStage { FIRST_RELEASE, PHASE_1, PHASE_2, PHASE_3, PREVIEW }
enum class TextDirection { LTR, RTL }

data class LocaleDefinition(
    val tag: String,
    val stage: LocaleStage,
    val displayName: String = tag,
    val direction: TextDirection = TextDirection.LTR,
    val mandatory: Boolean = false
)

enum class SundaneseDialect(val id: String, val displayName: String) {
    LEMES("lemes", "Sunda Lemes"),
    LOMA("loma", "Sunda Loma")
}

object LocaleRegistry {
    const val DEFAULT_TAG = "id-ID"

    val locales = listOf(
        LocaleDefinition("id-ID", LocaleStage.FIRST_RELEASE, mandatory = true),
        LocaleDefinition("en-US", LocaleStage.FIRST_RELEASE),
        LocaleDefinition("ja-JP", LocaleStage.PHASE_1, displayName = "日本語"),
        LocaleDefinition("de-DE", LocaleStage.PHASE_3, displayName = "Deutsch"),
        LocaleDefinition("ko-KR", LocaleStage.PHASE_2, displayName = "한국어 · 표준어 (South Korea)"),
        LocaleDefinition("ko-KP", LocaleStage.PHASE_2, displayName = "조선말 · 문화어 (North Korea)"),
        LocaleDefinition("ru-RU", LocaleStage.PHASE_3, displayName = "Русский"),
        LocaleDefinition("ar", LocaleStage.PREVIEW, TextDirection.RTL)
    )

    val sundaneseDialects = SundaneseDialect.entries.toList()

    fun find(tag: String?): LocaleDefinition? =
        locales.firstOrNull { it.tag.equals(tag?.trim(), ignoreCase = true) }

    fun resolveForFirstRelease(requestedTag: String?): LocaleDefinition =
        find(requestedTag)
            ?.takeIf { it.stage == LocaleStage.FIRST_RELEASE }
            ?: find(DEFAULT_TAG)!!

    fun fallbackChain(requestedTag: String?): List<String> {
        val requested = find(requestedTag)?.tag
        return listOfNotNull(requested, DEFAULT_TAG).distinct()
    }
}
