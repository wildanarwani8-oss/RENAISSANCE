"use client";

import { useState } from "react";

const spaces = [
  { id: "academic", number: "01", title: "Academic & Learning", description: "Ruang belajar, mengajar, dan bertumbuh bersama.", detail: "Fondasi akademik LYCEUM akan menghubungkan materi, kelas, pendidik, dan perjalanan belajar dalam satu pengalaman.", tag: "ACADEMIC" },
  { id: "faber", number: "02", title: "Faber Ludens", description: "Ruang eksplorasi, kreativitas, dan pengalaman belajar.", detail: "Belajar melalui rasa ingin tahu, permainan, eksperimen, dan karya yang bisa dibagikan.", tag: "CREATE & PLAY" },
  { id: "studio", number: "03", title: "Studio & Virtual Classroom", description: "Ruang produksi konten dan pembelajaran virtual.", detail: "Studio produksi pembelajaran digital, video edukasi, dan kelas virtual yang ringan diakses.", tag: "PRODUCTION" },
];

const foundations = [
  ["Application", "Application shell", "Ready"],
  ["Identity", "Security foundation", "Foundation"],
  ["Data & API", "PostgreSQL + Drizzle contracts", "Foundation"],
  ["AINUN Core", "Orchestration & approval guard", "Foundation"],
];

export default function Dashboard() {
  const [activeSpace, setActiveSpace] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState(true);
  const selected = spaces.find((space) => space.id === activeSpace);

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
          <a className="nav-item" href="#learning"><span aria-hidden="true">▤</span> Ruang belajar</a>
          <a className="nav-item" href="#foundations"><span aria-hidden="true">◈</span> Fondasi sistem</a>
        </nav>
        <div className="sidebar-bottom"><span className="status-dot" /> LYCEUM preview <small>BUILD B7</small></div>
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
              <a className="primary-link" href="#learning" onClick={() => setActiveSpace("academic")}>Jelajahi ruang belajar <span>↗</span></a>
            </div>
            <div className="welcome-emblem" aria-hidden="true"><span>✳</span><strong>IX</strong><small>LEARN · CREATE · GROW</small></div>
            <button type="button" className="dismiss-welcome" onClick={() => setShowWelcome(false)} aria-label="Tutup sambutan">×</button>
          </section>}

          <section className="overview-row" aria-label="Ringkasan LYCEUM">
            <div><span className="metric-label">EKOSISTEM</span><strong>01</strong><small>platform pendidikan</small></div>
            <div><span className="metric-label">RUANG UTAMA</span><strong>03</strong><small>jalur pengalaman</small></div>
            <div><span className="metric-label">FONDASI</span><strong>04</strong><small>lapisan terintegrasi</small></div>
          </section>

          <section className="learning-section" id="learning">
            <div className="section-heading">
              <div><p className="eyebrow">YOUR WORLD, YOUR JOURNEY</p><h2>Pilih ruang perjalananmu</h2></div>
              <p>Setiap ruang tumbuh di atas fondasi LYCEUM yang saling terhubung.</p>
            </div>
            <div className="learning-grid">
              {spaces.map((space) => <button className={activeSpace === space.id ? "learning-card selected" : "learning-card"} key={space.id} onClick={() => setActiveSpace(activeSpace === space.id ? null : space.id)} aria-expanded={activeSpace === space.id} aria-controls="space-detail">
                <span className="card-top"><span>{space.number}</span><span className="card-arrow">↗</span></span>
                <span className="card-tag">{space.tag}</span>
                <strong>{space.title}</strong>
                <span className="card-description">{space.description}</span>
                <span className="card-action">{activeSpace === space.id ? "Tutup detail" : "Kenali ruang"} <span>→</span></span>
              </button>)}
            </div>
            {selected && <div id="space-detail" className="space-detail" role="region" aria-label={`Detail ${selected.title}`} aria-live="polite"><div><span className="card-tag">RUANG {selected.number}</span><h3>{selected.title}</h3><p>{selected.detail}</p></div><button type="button" onClick={() => setActiveSpace(null)} aria-label="Tutup detail">×</button></div>}
          </section>

          <section className="foundation-section" id="foundations">
            <div className="section-heading compact"><div><p className="eyebrow">BUILT ON TRUST</p><h2>Fondasi LYCEUM</h2></div><span className="foundation-note">Status implementasi B3–B6</span></div>
            <div className="foundation-list">
              {foundations.map(([label, detail, status], index) => <div className="foundation-item" key={label}>
                <span className="foundation-index">0{index + 1}</span><div><strong>{label}</strong><small>{detail}</small></div><span className="foundation-status">{status}</span>
              </div>)}
            </div>
          </section>
          <footer className="app-footer"><span>LYCEUM | IX — Imperial Academy</span><span>Human dignity · Lifelong learning · Meaningful creation</span></footer>
        </div>
      </section>
    </main>
  );
}
