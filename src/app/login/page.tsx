import Link from "next/link";

export default function LoginPage() {
  return (
    <main className="destination-page">
      <div className="destination-panel">
        <p className="eyebrow">LYCEUM | IX · IDENTITY</p>
        <h1>Masuk ke LYCEUM</h1>
        <p>Fondasi identitas dan otorisasi sudah tersedia, tetapi penyedia login belum dikonfigurasi.</p>
        <div className="destination-status">LOGIN BELUM DIAKTIFKAN</div>
        <p className="destination-detail">
          Demi keamanan, LYCEUM tidak menyediakan formulir login semu atau
          membuat sesi pengguna tanpa verifikasi identitas.
        </p>
        <Link className="primary-link" href="/">Kembali ke beranda <span>↗</span></Link>
      </div>
    </main>
  );
}
