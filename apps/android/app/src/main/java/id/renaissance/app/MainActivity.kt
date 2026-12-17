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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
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

private val Ink = Color(0xFF0D1422)
private val Panel = Color(0xFF182337)
private val PanelRaised = Color(0xFF202E45)
private val Gold = Color(0xFFC9AA68)
private val TextPrimary = Color(0xFFF2F3F5)
private val TextMuted = Color(0xFFA6B0BF)
private val Hairline = Color(0xFF2B3A50)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary = Gold,
                    background = Ink,
                    surface = Panel,
                    onPrimary = Ink,
                    onBackground = TextPrimary,
                    onSurface = TextPrimary
                )
            ) {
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
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(horizontal = 22.dp)
                .padding(top = 18.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(26.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    Text(
                        "RENAISSANCE",
                        color = Gold,
                        fontSize = 11.sp,
                        letterSpacing = 3.2.sp,
                        fontWeight = FontWeight.Medium
                    )
                    Text(
                        "Ruang bertumbuh.",
                        color = TextPrimary,
                        fontSize = 25.sp,
                        lineHeight = 30.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
                Surface(shape = CircleShape, color = PanelRaised) {
                    Text(
                        "IX",
                        modifier = Modifier.padding(horizontal = 13.dp, vertical = 8.dp),
                        color = Gold,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Light
                    )
                }
            }

            Card(
                shape = RoundedCornerShape(24.dp),
                colors = CardDefaults.cardColors(containerColor = PanelRaised),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(horizontal = 22.dp, vertical = 21.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        "SELAMAT DATANG",
                        color = Gold,
                        fontSize = 10.sp,
                        letterSpacing = 2.4.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        "Bangun pikiran. Perluas kemungkinan.",
                        color = TextPrimary,
                        fontSize = 23.sp,
                        lineHeight = 29.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        "Tempat belajar, merenung, dan menciptakan sesuatu yang bermakna.",
                        color = TextMuted,
                        fontSize = 13.sp,
                        lineHeight = 19.sp
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(13.dp)) {
                Text(
                    "RUANG UTAMA",
                    color = Gold,
                    fontSize = 10.sp,
                    letterSpacing = 2.3.sp,
                    fontWeight = FontWeight.SemiBold
                )
                FeatureCard("01", "Wisdom Library", "Filsafat, gagasan, dan kebijaksanaan dunia.")
                FeatureCard("02", "AINUN Core", "Ruang berpikir, merencanakan, dan berkarya.")
                FeatureCard("03", "Learning Studio", "Belajar, menyusun ide, dan menyimpan catatan.")
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Panel, RoundedCornerShape(18.dp))
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                Text(
                    "DIBANGUN UNTUKMU",
                    color = Gold,
                    fontSize = 10.sp,
                    letterSpacing = 1.8.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    "Offline-first · Mobile-first",
                    color = TextPrimary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Medium
                )
                Text(
                    "Fondasi Renaissance yang tumbuh bertahap, dengan perhatian pada data dan privasi.",
                    color = TextMuted,
                    fontSize = 12.sp,
                    lineHeight = 18.sp
                )
            }

            Text(
                "RENAISSANCE  ·  V0.1.0",
                color = TextMuted,
                fontSize = 10.sp,
                letterSpacing = 1.1.sp
            )
        }
    }
}

@Composable
private fun FeatureCard(number: String, title: String, description: String) {
    Card(
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = Panel),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 17.dp, vertical = 17.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(15.dp)
        ) {
            Text(
                number,
                color = Gold,
                fontSize = 11.sp,
                fontWeight = FontWeight.Medium,
                letterSpacing = 1.sp
            )
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                Text(
                    title,
                    color = TextPrimary,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    description,
                    color = TextMuted,
                    fontSize = 12.sp,
                    lineHeight = 17.sp
                )
            }
            Text("›", color = Gold, fontSize = 25.sp, lineHeight = 25.sp)
        }
    }
}
