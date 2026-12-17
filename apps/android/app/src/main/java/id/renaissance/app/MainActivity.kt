package id.renaissance.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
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
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Ink = Color(0xFF111827)
private val Gold = Color(0xFFD6B56D)
private val Muted = Color(0xFF9CA3AF)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(
                primary = Gold,
                background = Ink,
                surface = Color(0xFF1B2433),
                onPrimary = Ink,
                onBackground = Color(0xFFF8FAFC),
                onSurface = Color(0xFFF8FAFC)
            )) {
                RenaissanceHome()
            }
        }
    }
}

@Composable
private fun RenaissanceHome() {
    Surface(modifier = Modifier.fillMaxSize(), color = Ink) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 22.dp, vertical = 28.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text("RENAISSANCE", color = Gold, fontSize = 12.sp, letterSpacing = 3.sp)
                    Text("Ruang bertumbuh.", fontSize = 26.sp, fontWeight = FontWeight.Bold)
                }
                Text("IX", color = Gold, fontSize = 22.sp, fontWeight = FontWeight.Light)
            }

            Card(
                shape = RoundedCornerShape(28.dp),
                colors = CardDefaults.cardColors(containerColor = Color(0xFF263449)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(22.dp)) {
                    Text("SELAMAT DATANG", color = Gold, fontSize = 11.sp, letterSpacing = 2.sp)
                    Spacer(Modifier.height(10.dp))
                    Text(
                        "Bangun pikiran.\nPerluas kemungkinan.",
                        fontSize = 27.sp,
                        lineHeight = 34.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Spacer(Modifier.height(12.dp))
                    Text(
                        "Tempat belajar, merenung, dan menciptakan sesuatu yang bermakna.",
                        color = Muted,
                        fontSize = 14.sp,
                        lineHeight = 21.sp
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("RUANG UTAMA", color = Gold, fontSize = 11.sp, letterSpacing = 2.sp)
                FeatureCard("Wisdom Library", "Jelajahi gagasan, filsafat, dan kebijaksanaan dunia.")
                FeatureCard("AINUN Core", "Asisten pribadi untuk berpikir, merencanakan, dan berkarya.")
                FeatureCard("Learning Studio", "Ruang belajar dan catatan yang siap dikembangkan.")
            }

            Card(
                shape = RoundedCornerShape(22.dp),
                colors = CardDefaults.cardColors(containerColor = Color(0xFF1B2433)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Text("DIBANGUN UNTUKMU", color = Gold, fontSize = 11.sp, letterSpacing = 1.5.sp)
                    Spacer(Modifier.height(6.dp))
                    Text("Offline-first • Mobile-first", fontWeight = FontWeight.SemiBold)
                    Text(
                        "Fondasi awal Renaissance Android. Fitur akan tumbuh bertahap tanpa mengorbankan data dan privasi.",
                        color = Muted,
                        fontSize = 13.sp,
                        lineHeight = 19.sp
                    )
                }
            }
            Text("RENAISSANCE  ·  V0.1.0", color = Muted, fontSize = 11.sp)
        }
    }
}

@Composable
private fun FeatureCard(title: String, description: String) {
    Card(
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF1B2433)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier.padding(18.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(title, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                Spacer(Modifier.height(4.dp))
                Text(description, color = Muted, fontSize = 13.sp, lineHeight = 18.sp)
            }
            Text("›", color = Gold, fontSize = 28.sp)
        }
    }
}
