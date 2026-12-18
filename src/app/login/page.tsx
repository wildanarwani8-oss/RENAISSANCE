import { isIdentityRuntimeEnabled } from "@/modules/identity/activation";

export default function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return <LoginContent searchParams={searchParams} />;
}

async function LoginContent({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  if (!isIdentityRuntimeEnabled()) {
    return (
      <main className="destination-page">
        <div className="destination-panel">
          <p className="eyebrow">LYCEUM | IX · IDENTITY</p>
          <h1>Login belum diaktifkan</h1>
          <p className="destination-detail">Fitur akun dan sesi masih dinonaktifkan pada tahap ini.</p>
        </div>
      </main>
    );
  }
  return (
    <main className="destination-page">
      <div className="destination-panel">
        <p className="eyebrow">LYCEUM | IX · IDENTITY</p>
        <h1>Masuk ke LYCEUM</h1>
        <p>Gunakan akun LYCEUM untuk melanjutkan pembelajaran dan menyimpan progres.</p>
        {error === "invalid" ? <p role="alert" className="destination-status">Email atau kata sandi tidak sesuai.</p> : null}
        <form action="/api/v1/session" method="post" className="login-form">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required maxLength={320} />
          <label htmlFor="password">Kata sandi</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required maxLength={1024} />
          <button type="submit" className="primary-link">Masuk</button>
        </form>
        <p className="destination-detail">Autentikasi diverifikasi langsung oleh Supabase Auth. Kata sandi tidak disimpan oleh LYCEUM.</p>
      </div>
    </main>
  );
}
