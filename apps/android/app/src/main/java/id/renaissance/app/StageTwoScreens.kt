package id.renaissance.app

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.material3.OutlinedButton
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
import id.renaissance.app.navigation.RouteId

private fun localProfile(context: Context) =
    context.applicationContext.getSharedPreferences("renaissance_local_profile", Context.MODE_PRIVATE)

@Composable
fun PersonalProfileScreen(
    supportingRoutes: List<RouteId>,
    onNavigate: (RouteId) -> Unit
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val prefs = remember { localProfile(context) }
    var displayName by rememberSaveable { mutableStateOf(prefs.getString("display_name", "") ?: "") }
    var saved by rememberSaveable { mutableStateOf(false) }

    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text("RENAISSANCE  /  IDENTITAS", color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, letterSpacing = 2.sp)
            Text("Profil Saya", color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 30.sp)
            Text("Atur nama tampilan untuk pengalaman lokal di perangkat ini.", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp, lineHeight = 20.sp)
            OutlinedTextField(
                value = displayName,
                onValueChange = { displayName = it; saved = false },
                modifier = Modifier.fillMaxWidth(),
                label = { Text("Nama tampilan") },
                singleLine = true
            )
            Button(
                onClick = {
                    prefs.edit().putString("display_name", displayName.trim()).apply()
                    saved = true
                },
                enabled = displayName.trim().isNotEmpty(),
                modifier = Modifier.fillMaxWidth()
            ) { Text("Simpan profil") }
            if (saved) Text("Profil tersimpan di perangkat.", color = MaterialTheme.colorScheme.primary, fontSize = 12.sp)
            Column(
                Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface, RoundedCornerShape(12.dp))
                    .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(12.dp)).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text("STATUS AKUN", color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.5.sp)
                Text("Profil lokal · tanpa login", color = MaterialTheme.colorScheme.onSurface, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                Text("Sinkronisasi cloud dan akun online belum diaktifkan.", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp, lineHeight = 17.sp)
            }
            SupportingRouteLinks(supportingRoutes, onNavigate)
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
        RouteId.ACADEMY_TEACHER_WORKSPACE -> "Ruang Kerja Pengajar"
        RouteId.ACADEMY_VIRTUAL_CLASSROOM -> "Kelas Virtual"
        RouteId.ACADEMY_WISDOM_LIBRARY -> "Perpustakaan Kebijaksanaan"
        else -> "Cordova"
    }
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text("RENAISSANCE  /  ACADEMY", color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, letterSpacing = 2.sp)
            Text(title, color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 30.sp)
            Text("Ruang belajar dan pertukaran ilmu yang terinspirasi tradisi keilmuan Cordoba, Andalusia.", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp, lineHeight = 20.sp)
            ModuleCard("01", "Perpustakaan Kebijaksanaan", "Jelajahi fondasi filsafat, sejarah gagasan, dan kebijaksanaan lintas peradaban.") {
                onNavigate(RouteId.ACADEMY_WISDOM_LIBRARY)
            }
            ModuleCard("02", "Kelas Virtual", "Ruang untuk sesi belajar, materi, dan interaksi kelas. Integrasi kelas daring menyusul.") {
                onNavigate(RouteId.ACADEMY_VIRTUAL_CLASSROOM)
            }
            ModuleCard("03", "Ruang Kerja Pengajar", "Persiapan pembelajaran dan ruang kerja pendidik. Fitur pengelolaan kelas menyusul.") {
                onNavigate(RouteId.ACADEMY_TEACHER_WORKSPACE)
            }
            SupportingRouteLinks(supportingRoutes.filter { it != route }, onNavigate)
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
        RouteId.STUDIO_FABER_LABS -> "Laboratorium Faber"
        RouteId.STUDIO_LIVING_WORLD -> "Dunia Virtual"
        else -> "Faber Ludens Studio"
    }
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text("RENAISSANCE  /  FABER LUDENS", color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, letterSpacing = 2.sp)
            Text(title, color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 30.sp)
            Text("Ruang eksplorasi, kreasi, eksperimen, dan pengalaman belajar yang menyenangkan.", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp, lineHeight = 20.sp)
            ModuleCard("01", "Laboratorium Faber", "Area eksperimen ide dan prototipe kreatif.") {
                onNavigate(RouteId.STUDIO_FABER_LABS)
            }
            ModuleCard("02", "Dunia Virtual", "Ruang pengalaman interaktif. Konten dunia virtual akan ditambahkan bertahap.") {
                onNavigate(RouteId.STUDIO_LIVING_WORLD)
            }
            ModuleCard("03", "Produksi & Kelas Virtual", "Ruang produksi media dan pembelajaran digital.") {
                onNavigate(RouteId.STUDIO)
            }
            SupportingRouteLinks(supportingRoutes.filter { it != route }, onNavigate)
        }
    }
}

@Composable
private fun ModuleCard(number: String, title: String, description: String, onClick: () -> Unit) {
    Column(
        Modifier.fillMaxWidth().clickable(onClick = onClick)
            .background(MaterialTheme.colorScheme.surface, RoundedCornerShape(12.dp))
            .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(12.dp)).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(number, color = MaterialTheme.colorScheme.primary, fontFamily = FontFamily.Serif, fontSize = 14.sp)
            Text("BUKA RUANG  →", color = MaterialTheme.colorScheme.primary, fontSize = 8.sp, letterSpacing = 1.sp)
        }
        Text(title, color = MaterialTheme.colorScheme.onSurface, fontFamily = FontFamily.Serif, fontSize = 19.sp)
        Text(description, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp, lineHeight = 17.sp)
    }
}
