package id.renaissance.app

import android.content.Context
import androidx.datastore.core.handlers.ReplaceFileCorruptionHandler
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import java.io.IOException

private val Context.renaissancePreferences by preferencesDataStore(
    name = "renaissance_preferences",
    corruptionHandler = ReplaceFileCorruptionHandler<Preferences> { emptyPreferences() }
)

class ThemePreferenceRepository(context: Context) {
    private val store = context.renaissancePreferences
    private val themeIdKey = stringPreferencesKey("appearance.theme_id")

    val themeId: Flow<String> = store.data
        .catch { error ->
            if (error is IOException) emit(emptyPreferences()) else throw error
        }
        .map { preferences ->
            preferences[themeIdKey]
                ?.takeIf { storedId -> ThemePreset.entries.any { it.id == storedId } }
                ?: ThemePreset.default.id
        }

    suspend fun setTheme(themeId: String) {
        require(ThemePreset.entries.any { it.id == themeId }) { "Unknown Renaissance theme: $themeId" }
        store.edit { preferences -> preferences[themeIdKey] = themeId }
    }
}
