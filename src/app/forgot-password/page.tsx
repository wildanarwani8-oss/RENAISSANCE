"use client";

import { useState } from "react";
import type { FormEvent } from "react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/password/recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) throw new Error("Permintaan belum dapat diproses. Coba lagi sebentar.");
      setSent(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Terjadi kesalahan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="destination-page">
      <section className="destination-panel">
        <p className="eyebrow">LYCEUM | IX · PEMULIHAN AKUN</p>
        <h1>Lupa password?</h1>
        {sent ? (
          <p role="status" className="destination-status">Jika email tersebut terdaftar, tautan pemulihan akan dikirim. Periksa inbox dan folder spam.</p>
        ) : (
          <>
            <p>Masukkan email akun LYCEUM. Kami akan mengirim tautan untuk membuat password baru jika akun cocok.</p>
            <form className="recovery-form" onSubmit={submit}>
              <label htmlFor="recovery-email">Email akun</label>
              <input id="recovery-email" type="email" autoComplete="email" required maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} />
              {error ? <p role="alert" className="destination-status">{error}</p> : null}
              <button className="primary-link" type="submit" disabled={busy}>{busy ? "Mengirim..." : "Kirim tautan pemulihan"}</button>
            </form>
          </>
        )}
        <a className="destination-back" href="/login">Kembali ke halaman masuk</a>
      </section>
    </main>
  );
}
