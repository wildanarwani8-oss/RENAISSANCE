package id.renaissance.app

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.res.stringResource
import id.renaissance.app.navigation.RouteId

data class AinunDraft(
    val id: String,
    val text: String,
    val createdAt: Long
)

class AinunDraftRepository(context: Context, accountScope: String = "anonymous") {
    private val localStore = EncryptedLocalTextStore(
        context,
        LocalAccountStorageNamespace.preferencesName("ainun_local_drafts", accountScope)
    )

    fun load(): List<AinunDraft> {
        val raw = runCatching { localStore.getString("drafts", "[]") }.getOrDefault("[]")
        return runCatching {
            val array = JSONArray(raw)
            (0 until array.length()).mapNotNull { index ->
                val item = array.optJSONObject(index) ?: return@mapNotNull null
                val id = item.optString("id")
                val text = item.optString("text").trim()
                if (id.isBlank() || text.isBlank()) null
                else AinunDraft(id, text, item.optLong("createdAt"))
            }.sortedByDescending { it.createdAt }
        }.getOrDefault(emptyList())
    }

    fun save(drafts: List<AinunDraft>) {
        val array = JSONArray()
        drafts.forEach { draft ->
            array.put(JSONObject().put("id", draft.id).put("text", draft.text).put("createdAt", draft.createdAt))
        }
        localStore.putString("drafts", array.toString())
    }

    fun loadComposer(): String = runCatching { localStore.getString("composer_text", "") }.getOrDefault("")

    fun saveComposer(text: String) {
        localStore.putString("composer_text", text)
    }

    fun create(text: String): AinunDraft {
        val draft = AinunDraft(UUID.randomUUID().toString(), text.trim(), System.currentTimeMillis())
        save(load() + draft)
        return draft
    }
}

@Composable
fun AinunInteractionScreen(
    repository: AinunDraftRepository,
    supportingRoutes: List<RouteId>,
    onNavigate: (RouteId) -> Unit
) {
    val drafts = remember { mutableStateListOf<AinunDraft>().apply { addAll(repository.load()) } }
    var prompt by remember { mutableStateOf(repository.loadComposer()) }

    Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(
            modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(stringResource(R.string.ainun_section_heading), color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, letterSpacing = 2.sp)
            Text("AINUN CORE", color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 30.sp)
            Text(
                stringResource(R.string.ainun_intro),
                color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp, lineHeight = 20.sp
            )
            SupportingRouteLinks(supportingRoutes, onNavigate)

            Column(
                modifier = Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface, RoundedCornerShape(14.dp))
                    .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(14.dp)).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(stringResource(R.string.new_task_heading), color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, letterSpacing = 1.8.sp, fontWeight = FontWeight.Bold)
                OutlinedTextField(
                    value = prompt,
                    onValueChange = { prompt = it; repository.saveComposer(it) },
                    modifier = Modifier.fillMaxWidth(),
                    minLines = 3,
                    placeholder = { Text(stringResource(R.string.task_placeholder)) },
                    label = { Text(stringResource(R.string.task_label)) }
                )
                Button(
                    onClick = {
                        val text = prompt.trim()
                        if (text.isNotEmpty()) {
                            drafts.add(0, repository.create(text))
                            prompt = ""
                            repository.saveComposer("")
                        }
                    },
                    enabled = prompt.isNotBlank(),
                    modifier = Modifier.fillMaxWidth()
                ) { Text(stringResource(R.string.action_save_draft)) }
                Text(
                    stringResource(R.string.draft_local_notice),
                    color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 10.sp, lineHeight = 15.sp
                )
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(stringResource(R.string.local_history_heading), color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, letterSpacing = 1.8.sp, fontWeight = FontWeight.Bold)
                Text(stringResource(R.string.draft_count, drafts.size), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 10.sp)
            }

            if (drafts.isEmpty()) {
                Text(
                    stringResource(R.string.empty_drafts),
                    color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp, lineHeight = 18.sp
                )
            } else {
                drafts.forEach { draft ->
                    Column(
                        modifier = Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(12.dp))
                            .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(12.dp)).padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(stringResource(R.string.local_draft_label), color = MaterialTheme.colorScheme.primary, fontSize = 8.sp, letterSpacing = 1.4.sp, fontWeight = FontWeight.Bold)
                        Text(draft.text, color = MaterialTheme.colorScheme.onSurface, fontSize = 13.sp, lineHeight = 19.sp)
                        Text(stringResource(R.string.draft_not_run), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 10.sp)
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
        }
    }
}
