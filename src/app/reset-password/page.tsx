"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

export default function ResetPasswordPage() {
  const [accessToken, setAccessToken] = useState("");
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const token = params.get("access_token") ?? "";
    const type = params.get("type");
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (token && type === "recovery") {
      setAccessToken(token);
      setReady(true);
    }
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < 12) {
      setError("Gunakan password minimal 12 karakter.");
      return;
    }
    if (password !== confirmation) {
      setError("Konfirmasi password belum sama.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/v1/password/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken, password }),
      });
      if (!response.ok) throw new Error("Tautan tidak valid atau sudah kedaluwarsa. Minta tautan pemulihan baru.");
      setComplete(true);
      setAccessToken("");
      setPassword("");
      setConfirmation("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Password belum dapat diperbarui.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="destination-page">
      <section className="destination-panel">
        <p className="eyebrow">LYCEUM | IX · PEMULIHAN AKUN</p>
        <h1>Buat password baru</h1>
        {complete ? (
          <>
            <p role="status" className="destination-status">Password berhasil diperbarui. Silakan masuk menggunakan password baru.</p>
            <a className="primary-link" href="/login">Kembali ke halaman masuk</a>
          </>
        ) : !ready ? (
          <>
            <p>Tautan pemulihan belum terverifikasi atau sudah kedaluwarsa. Silakan minta tautan baru dari halaman lupa password.</p>
            <a className="primary-link" href="/forgot-password">Minta tautan baru</a>
          </>
        ) : (
          <form className="recovery-form" onSubmit={submit}>
            <label htmlFor="new-password">Password baru</label>
            <div className="password-field">
              <input id="new-password" type={visible ? "text" : "password"} autoComplete="new-password" minLength={12} required value={password} onChange={(event) => setPassword(event.target.value)} />
              <button className="password-visibility" type="button" aria-label={visible ? "Sembunyikan password" : "Lihat password"} aria-pressed={visible} onClick={() => setVisible((value) => !value)}>{visible ? "Sembunyikan" : "Lihat"}</button>
            </div>
            <label htmlFor="confirm-password">Ulangi password baru</label>
            <input id="confirm-password" type={visible ? "text" : "password"} autoComplete="new-password" minLength={12} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
            {error ? <p role="alert" className="destination-status">{error}</p> : null}
            <button className="primary-link" type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan password baru"}</button>
          </form>
        )}
      </section>
    </main>
  );
}
