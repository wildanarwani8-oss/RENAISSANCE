"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "renaissance.personal-notes.v1";

export default function OfflineWorkspace() {
  const [note, setNote] = useState("");
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    setOnline(navigator.onLine);
    const updateNetwork = () => setOnline(navigator.onLine);
    window.addEventListener("online", updateNetwork);
    window.addEventListener("offline", updateNetwork);
    try { setNote(window.localStorage.getItem(STORAGE_KEY) ?? ""); }
    catch { /* Local storage can be unavailable in restricted browser contexts. */ }
    setReady(true);
    return () => {
      window.removeEventListener("online", updateNetwork);
      window.removeEventListener("offline", updateNetwork);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { window.localStorage.setItem(STORAGE_KEY, note); }
    catch { /* Keep editing available even if storage is unavailable. */ }
  }, [note, ready]);

  return (
    <section className="offline-workspace" aria-labelledby="offline-workspace-title">
      <div className="offline-workspace-heading">
        <div><p className="eyebrow">PERSONAL WORKSPACE</p><h2 id="offline-workspace-title">Catatan kerja</h2></div>
        <span className={online ? "network-pill online" : "network-pill offline"}>{online ? "ONLINE" : "OFFLINE"}</span>
      </div>
      <p className="offline-workspace-copy">Tulis ide, rencana konten, atau pekerjaan. Catatan tersimpan otomatis di perangkat ini dan tetap bisa dibuka tanpa internet.</p>
      <label className="offline-note-label" htmlFor="personal-work-note">Catatan pribadi</label>
      <textarea id="personal-work-note" value={note} onChange={(event) => setNote(event.target.value)} rows={5} maxLength={10000} placeholder="Tulis ide video Pak Guru Aidan, daftar calon klien, atau rencana kerja hari ini…" />
      <div className="offline-note-footer"><span>{ready ? "Tersimpan di perangkat ini" : "Memuat catatan…"}</span><span>{note.length.toLocaleString("id-ID")}/10.000</span></div>
    </section>
  );
}
