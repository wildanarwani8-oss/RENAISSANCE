"use client";

import { useEffect, useState } from "react";
import { spaces } from "@/shared/modules/catalog";

type HealthPayload = {
  ok: boolean;
  data?: {
    capabilities: {
      application: string;
      identity: string;
      data: string;
      ainunCore: string;
    };
  };
};

const foundations = [
  ["Application", "Application shell", "Ready"],
  ["Identity", "Security foundation", "Foundation"],
  ["Data & API", "PostgreSQL + Drizzle contracts", "Foundation"],
  ["AINUN Core", "Orchestration & approval guard", "Foundation"],
];

function readableStatus(value: string | undefined): string {
  const labels: Record<string, string> = {
    available: "Available",
    provider_configured: "Provider configured",
    foundation_only: "Provider not configured",
    configured_not_connected: "URL configured, not connected",
    connected: "Connected",
    unavailable: "Unavailable",
    not_configured: "Not configured",
    contracts_only: "Contracts only",
  };
  return value ? labels[value] ?? value : "Loading";
}

export default function Dashboard() {
  const [activeSpace, setActiveSpace] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState(true);
  const [health, setHealth] = useState<HealthPayload["data"] | null>(null);
  const [healthState, setHealthState] = useState<"loading" | "ready" | "error">("loading");
  const selected = spaces.find((space) => space.id === activeSpace);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/health", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Health endpoint unavailable");
        return response.json() as Promise<HealthPayload>;
      })
      .then((payload) => {
        if (!payload.ok || !payload.data) throw new Error("Invalid health response");
        setHealth(payload.data);
        setHealthState("ready");
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setHealthState("error");
      });
    return () => controller.abort();
  }, []);

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#home" aria-label="LYCEUM beranda">
          <span className="brand-mark">L</span>
          <span><strong>LYCEUM <i>|</i> IX</strong><small>IMPERIAL ACADEMY</small></span>
        </a>
        <p className="nav-caption">RUANG UTAMA</p>
        <nav className="side-nav" aria-label="Navigasi utama">
          <a className="nav-item active" href="#home" aria-current="page"><span aria-hidden="true">⌂</span> Beranda</a>
          <a className="nav-item" href="/learn"><span aria-hidden="true">▤</span> Mulai belajar</a>
          <a className="nav-item" href="#foundations"><span aria-hidden="true">◈</span> Fondasi sistem</a>
          <a className="nav-item" href="/login"><span aria-hidden="true">↗</span> Masuk</a>
        </nav>
        <div className="sidebar-bottom"><span className="status-dot" /> LYCEUM preview <small>BUILD B10</small></div>
      </aside>

      <section className="workspace" id="home">
        <header className="workspace-topbar">
          <div><span className="breadcrumb">LYCEUM <b>/</b> BERANDA</span><span className="topbar-subtitle">Ruang tumbuh dan berkarya</span></div>
          <span className="preview-pill"><span /> PREVIEW</span>
        </header>

        <div className="dashboard-content">
          {showWelcome && <section className="welcome-banner">
            <div className="welcome-copy">
              <p className="eyebrow">THE RENAISSANCE OF LEARNING</p>
              <h1>Selamat datang di <em>LYCEUM.</em></h1>
              <p>Belajar bukan sekadar mengetahui. Belajar adalah menjadi. Temukan ruang untuk belajar, mencipta, dan bertumbuh.</p>
              <a className="primary-link" href="/learn">Jelajahi pengalaman belajar <span>↗</span></a>
            </div>
            <div className="welcome-emblem" aria-hidden="true"><span>✳</span><strong>IX</strong><small>LEARN · CREATE · GROW</small></div>
            <button type="button" className="dismiss-welcome" onClick={() => setShowWelcome(false)} aria-label="Tutup sambutan">×</button>
          </section>}

          <section className="overview-row" aria-label="Ringkasan LYCEUM">
            <div><span className="metric-label">EKOSISTEM</span><strong>01</strong><small>platform pendidikan</small></div>
            <div><span className="metric-label">RUANG UTAMA</span><strong>03</strong><small>jalur pengalaman</small></div>
            <div><span className="metric-label">FONDASI</span><strong>04</strong><small>lapisan sistem</small></div>
          </section>

          <section className="learning-section" id="learning">
            <div className="section-heading">
              <div><p className="eyebrow">YOUR WORLD, YOUR JOURNEY</p><h2>Pilih ruang perjalananmu</h2></div>
              <p>Setiap ruang terdaftar pada katalog modul LYCEUM dan memiliki halaman tujuan.</p>
            </div>
            <div className="learning-grid">
              {spaces.map((space) => <article className="learning-entry" key={space.id}>
                <button className={activeSpace === space.id ? "learning-card selected" : "learning-card"} type="button" onClick={() => setActiveSpace(activeSpace === space.id ? null : space.id)} aria-expanded={activeSpace === space.id} aria-controls={`space-detail-${space.id}`}>
                  <span className="card-top"><span>{space.number}</span><span className="card-arrow">↗</span></span>
                  <span className="card-tag">{space.tag}</span>
                  <strong>{space.title}</strong>
                  <span className="card-description">{space.description}</span>
                  <span className="card-action">{activeSpace === space.id ? "Tutup detail" : "Kenali ruang"} <span>→</span></span>
                </button>
                <a className="space-link" href={space.href}>Masuk ke ruang <span>↗</span></a>
                <div id={`space-detail-${space.id}`} className="space-detail" role="region" aria-label={`Detail ${space.title}`} aria-live="polite" hidden={selected?.id !== space.id}><p>{space.detail}</p></div>
              </article>)}
            </div>
          </section>

          <section className="foundation-section" id="foundations">
            <div className="section-heading compact"><div><p className="eyebrow">BUILT ON TRUST</p><h2>Status fondasi LYCEUM</h2></div><span className="foundation-note">Data langsung dari API</span></div>
            <div className="integration-status" role="status" aria-live="polite">
              {healthState === "loading" && "Mengambil status sistem…"}
              {healthState === "error" && "Status API belum dapat dimuat. Coba segarkan halaman."}
              {healthState === "ready" && "Status sistem berhasil dimuat dari /api/v1/health."}
            </div>
            <div className="foundation-list">
              {foundations.map(([label, detail, fallback], index) => {
                const key = ["application", "identity", "data", "ainunCore"][index] as keyof NonNullable<HealthPayload["data"]>["capabilities"];
                const value = health?.capabilities[key];
                return <div className="foundation-item" key={label}>
                  <span className="foundation-index">0{index + 1}</span><div><strong>{label}</strong><small>{detail}</small></div><span className="foundation-status">{healthState === "ready" ? readableStatus(value) : healthState === "error" ? "Unavailable" : fallback}</span>
                </div>;
              })}
            </div>
          </section>
          <footer className="app-footer"><span>LYCEUM | IX — Imperial Academy</span><span>Human dignity · Lifelong learning · Meaningful creation</span></footer>
        </div>
      </section>
    </main>
  );
}
