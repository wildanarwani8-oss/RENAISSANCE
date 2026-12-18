package id.renaissance.app

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import java.io.IOException

internal val Context.renaissancePreferences by preferencesDataStore(
    name = "renaissance_preferences"
)

class ThemePreferenceRepository(context: Context) {
    private val store = context.renaissancePreferences
    private val themeIdKey = stringPreferencesKey("appearance.theme_id")

    val themeId: Flow<String> = store.data
        .catch { error ->
            if (error is IOException) emit(emptyPreferences()) else throw error
        }
        .map { preferences ->
            ThemePreset.canonicalIdFor(preferences[themeIdKey]) ?: ThemePreset.default.id
        }

    /**
     * Idempotently migrates only recognized legacy theme IDs.
     * Unknown values are intentionally retained for diagnostics and recovery.
     */
    suspend fun migrateLegacyThemeId(): Boolean = try {
        store.edit { preferences ->
            val storedId = preferences[themeIdKey]
            val canonicalId = ThemePreset.canonicalIdFor(storedId)
            if (storedId != null && canonicalId != null && storedId != canonicalId) {
                preferences[themeIdKey] = canonicalId
            }
        }
        true
    } catch (_: IOException) {
        false
    }

    suspend fun setTheme(themeId: String) {
        require(ThemePreset.entries.any { it.id == themeId }) { "Unknown Renaissance theme: $themeId" }
        store.edit { preferences -> preferences[themeIdKey] = themeId }
    }
}
