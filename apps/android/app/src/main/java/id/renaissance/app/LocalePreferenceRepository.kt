package id.renaissance.app

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import id.renaissance.app.locale.LocaleRegistry
import id.renaissance.app.locale.SundaneseDialect
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import java.io.IOException

data class LocalePreferences(
    val interfaceTag: String = LocaleRegistry.DEFAULT_TAG,
    val contentTag: String = LocaleRegistry.DEFAULT_TAG,
    val narrationTag: String = LocaleRegistry.DEFAULT_TAG,
    val subtitleTag: String = LocaleRegistry.DEFAULT_TAG,
    val sundaneseDialect: String? = null
)

class LocalePreferenceRepository(context: Context) {
    private val store = context.renaissancePreferences
    private val interfaceKey = stringPreferencesKey("locale.interface_tag")
    private val contentKey = stringPreferencesKey("locale.content_tag")
    private val narrationKey = stringPreferencesKey("locale.narration_tag")
    private val subtitleKey = stringPreferencesKey("locale.subtitle_tag")
    private val sundaneseDialectKey = stringPreferencesKey("locale.sundanese_dialect")

    val preferences: Flow<LocalePreferences> = store.data
        .catch { error ->
            if (error is IOException) emit(androidx.datastore.preferences.core.emptyPreferences())
            else throw error
        }
        .map { values ->
            LocalePreferences(
                interfaceTag = LocaleRegistry.resolveForFirstRelease(values[interfaceKey]).tag,
                contentTag = LocaleRegistry.resolveForFirstRelease(values[contentKey]).tag,
                narrationTag = LocaleRegistry.resolveForFirstRelease(values[narrationKey]).tag,
                subtitleTag = LocaleRegistry.resolveForFirstRelease(values[subtitleKey]).tag,
                sundaneseDialect = values[sundaneseDialectKey]
                    ?.takeIf { value -> SundaneseDialect.entries.any { it.id == value } }
            )
        }

    suspend fun setInterfaceLocale(tag: String) = setFirstReleaseLocale(interfaceKey, tag)
    suspend fun setContentLocale(tag: String) = setFirstReleaseLocale(contentKey, tag)
    suspend fun setNarrationLocale(tag: String) = setFirstReleaseLocale(narrationKey, tag)
    suspend fun setSubtitleLocale(tag: String) = setFirstReleaseLocale(subtitleKey, tag)

    suspend fun setSundaneseDialect(dialect: SundaneseDialect) {
        store.edit { it[sundaneseDialectKey] = dialect.id }
    }

    private suspend fun setFirstReleaseLocale(key: androidx.datastore.preferences.core.Preferences.Key<String>, tag: String) {
        val definition = requireNotNull(LocaleRegistry.find(tag)) {
            "Unknown locale: $tag"
        }
        require(definition.stage == id.renaissance.app.locale.LocaleStage.FIRST_RELEASE) {
            "Locale is not enabled for first release: $tag"
        }
        store.edit { it[key] = definition.tag }
    }
}
