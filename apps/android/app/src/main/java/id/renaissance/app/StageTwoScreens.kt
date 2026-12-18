package id.renaissance.app

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.res.stringResource
import id.renaissance.app.navigation.RouteId

private fun localProfile(context: Context) =
    EncryptedLocalTextStore(context.applicationContext, "renaissance_local_profile")

@Composable
fun PersonalProfileScreen(
    supportingRoutes: List<RouteId>,
    onNavigate: (RouteId) -> Unit
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val prefs = remember { localProfile(context) }
    val initialDisplayName = remember(prefs) { runCatching { prefs.getString("display_name", "") }.getOrNull() }
    var displayName by rememberSaveable { mutableStateOf(initialDisplayName.orEmpty()) }
    var profileStorageAvailable by remember { mutableStateOf(initialDisplayName != null) }
    var saved by rememberSaveable { mutableStateOf(false) }

    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(stringResource(R.string.profile_eyebrow), color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, letterSpacing = 2.sp)
            Text(stringResource(R.string.profile_title), color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 30.sp)
            Text(stringResource(R.string.profile_intro), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp, lineHeight = 20.sp)
            if (!profileStorageAvailable) {
                Text(stringResource(R.string.local_data_recovery_warning), color = MaterialTheme.colorScheme.error, fontSize = 11.sp, lineHeight = 17.sp)
            }
            OutlinedTextField(
                value = displayName,
                onValueChange = { displayName = it; saved = false },
                enabled = profileStorageAvailable,
                modifier = Modifier.fillMaxWidth(),
                label = { Text(stringResource(R.string.profile_display_name)) },
                singleLine = true
            )
            Button(
                onClick = {
                    runCatching { prefs.putString("display_name", displayName.trim()) }
                        .onSuccess { saved = true }
                        .onFailure { profileStorageAvailable = false; saved = false }
                },
                enabled = profileStorageAvailable && displayName.trim().isNotEmpty(),
                modifier = Modifier.fillMaxWidth()
            ) { Text(stringResource(R.string.profile_save)) }
            if (saved) Text(stringResource(R.string.profile_saved), color = MaterialTheme.colorScheme.primary, fontSize = 12.sp)
            MobileIdentityPanel()
            Column(
                Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface, RoundedCornerShape(12.dp))
                    .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(12.dp)).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(stringResource(R.string.profile_account_status), color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.5.sp)
                Text(stringResource(R.string.profile_local_only), color = MaterialTheme.colorScheme.onSurface, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                Text(stringResource(R.string.profile_cloud_notice), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp, lineHeight = 17.sp)
            }
            SupportingRouteLinks(supportingRoutes.filterNot { it == RouteId.PERSONAL_PROFILE }, onNavigate)
        }
    }
}

@Composable
fun CordovaAcademyScreen(
    route: RouteId,
    supportingRoutes: List<RouteId>,
    onNavigate: (RouteId) -> Unit
) {
    val title = when (route) {
        RouteId.ACADEMY_TEACHER_WORKSPACE -> stringResource(R.string.academy_teacher_title)
        RouteId.ACADEMY_VIRTUAL_CLASSROOM -> stringResource(R.string.academy_classroom_title)
        RouteId.ACADEMY_WISDOM_LIBRARY -> stringResource(R.string.academy_library_title)
        else -> stringResource(R.string.academy_title)
    }
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(stringResource(R.string.academy_eyebrow), color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, letterSpacing = 2.sp)
            Text(title, color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 30.sp)
            Text(stringResource(R.string.academy_intro), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp, lineHeight = 20.sp)
            Text(stringResource(R.string.modules_preview_notice), color = MaterialTheme.colorScheme.primary, fontSize = 11.sp, lineHeight = 17.sp)
            ModuleCard("01", stringResource(R.string.academy_library_title), stringResource(R.string.academy_library_description), route != RouteId.ACADEMY_WISDOM_LIBRARY) {
                onNavigate(RouteId.ACADEMY_WISDOM_LIBRARY)
            }
            ModuleCard("02", stringResource(R.string.academy_classroom_title), stringResource(R.string.academy_classroom_description), route != RouteId.ACADEMY_VIRTUAL_CLASSROOM) {
                onNavigate(RouteId.ACADEMY_VIRTUAL_CLASSROOM)
            }
            ModuleCard("03", stringResource(R.string.academy_teacher_title), stringResource(R.string.academy_teacher_description), route != RouteId.ACADEMY_TEACHER_WORKSPACE) {
                onNavigate(RouteId.ACADEMY_TEACHER_WORKSPACE)
            }
        }
    }
}

@Composable
fun FaberStudioScreen(
    route: RouteId,
    supportingRoutes: List<RouteId>,
    onNavigate: (RouteId) -> Unit
) {
    val title = when (route) {
        RouteId.STUDIO_FABER_LABS -> stringResource(R.string.studio_labs_title)
        RouteId.STUDIO_LIVING_WORLD -> stringResource(R.string.studio_world_title)
        RouteId.STUDIO_PRODUCTION -> stringResource(R.string.studio_production_title)
        else -> stringResource(R.string.studio_title)
    }
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(stringResource(R.string.studio_eyebrow), color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, letterSpacing = 2.sp)
            Text(title, color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 30.sp)
            Text(stringResource(R.string.studio_intro), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp, lineHeight = 20.sp)
            Text(stringResource(R.string.modules_preview_notice), color = MaterialTheme.colorScheme.primary, fontSize = 11.sp, lineHeight = 17.sp)
            ModuleCard("01", stringResource(R.string.studio_labs_title), stringResource(R.string.studio_labs_description), route != RouteId.STUDIO_FABER_LABS) {
                onNavigate(RouteId.STUDIO_FABER_LABS)
            }
            ModuleCard("02", stringResource(R.string.studio_world_title), stringResource(R.string.studio_world_description), route != RouteId.STUDIO_LIVING_WORLD) {
                onNavigate(RouteId.STUDIO_LIVING_WORLD)
            }
            ModuleCard("03", stringResource(R.string.studio_production_title), stringResource(R.string.studio_production_description), route != RouteId.STUDIO_PRODUCTION) {
                onNavigate(RouteId.STUDIO_PRODUCTION)
            }
        }
    }
}

@Composable
private fun ModuleCard(
    number: String,
    title: String,
    description: String,
    enabled: Boolean = true,
    onClick: () -> Unit
) {
    Column(
        Modifier.fillMaxWidth().clickable(enabled = enabled, onClick = onClick)
            .background(MaterialTheme.colorScheme.surface, RoundedCornerShape(12.dp))
            .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(12.dp)).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(number, color = MaterialTheme.colorScheme.primary, fontFamily = FontFamily.Serif, fontSize = 14.sp)
            Text(
                if (enabled) stringResource(R.string.action_open_space) else stringResource(R.string.module_current),
                color = MaterialTheme.colorScheme.primary, fontSize = 8.sp, letterSpacing = 1.sp
            )
        }
        Text(title, color = MaterialTheme.colorScheme.onSurface, fontFamily = FontFamily.Serif, fontSize = 19.sp)
        Text(description, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp, lineHeight = 17.sp)
    }
}
