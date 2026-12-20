"use client";

import { useState } from "react";

export default function LoginForm() {
  const [visible, setVisible] = useState(false);
  return (
    <form action="/api/v1/session" method="post" className="login-form">
      <label htmlFor="email">Email</label>
      <input id="email" name="email" type="email" autoComplete="email" required maxLength={320} />
      <label htmlFor="password">Kata sandi</label>
      <div className="password-field">
        <input id="password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" required maxLength={1024} />
        <button className="password-visibility" type="button" aria-label={visible ? "Sembunyikan kata sandi" : "Lihat kata sandi"} aria-pressed={visible} onClick={() => setVisible((value) => !value)}>
          {visible ? "Sembunyikan" : "Lihat"}
        </button>
      </div>
      <a className="forgot-password-link" href="/forgot-password">Lupa password?</a>
      <button type="submit" className="primary-link">Masuk</button>
    </form>
  );
}
