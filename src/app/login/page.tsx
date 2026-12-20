import LoginForm from "./login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="destination-page">
      <div className="destination-panel">
        <p className="eyebrow">LYCEUM | IX · IDENTITY</p>
        <h1>Masuk ke LYCEUM</h1>
        <p>Gunakan akun LYCEUM untuk melanjutkan pembelajaran dan menyimpan progres.</p>
        {error === "invalid" ? <p role="alert" className="destination-status">Email atau kata sandi tidak sesuai.</p> : null}
        <LoginForm />
        <p className="destination-detail">Autentikasi diverifikasi langsung oleh Supabase Auth. Kata sandi tidak disimpan oleh LYCEUM.</p>
      </div>
    </main>
  );
}
