const spaces = [
  {
    number: "01",
    title: "Academic & Learning",
    description: "Ruang untuk belajar, mengajar, dan bertumbuh bersama.",
    status: "Fondasi berikutnya",
  },
  {
    number: "02",
    title: "Faber Ludens",
    description: "Ruang eksplorasi, kreativitas, dan pengalaman belajar.",
    status: "Fondasi berikutnya",
  },
  {
    number: "03",
    title: "Studio & Virtual Classroom",
    description: "Ruang produksi konten dan pembelajaran virtual.",
    status: "Fondasi berikutnya",
  },
];

export default function Home() {
  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#home" aria-label="LYCEUM beranda">
          <span className="brand-mark">L</span>
          <span>
            <strong>LYCEUM <span className="brand-divider">|</span> IX</strong>
            <small>IMPERIAL ACADEMY</small>
          </span>
        </a>
        <span className="topbar-note">A place to learn, create, and become.</span>
      </header>

      <section className="hero" id="home">
        <div className="hero-copy">
          <p className="eyebrow">THE RENAISSANCE OF LEARNING</p>
          <h1>Belajar bukan sekadar mengetahui. <em>Belajar adalah menjadi.</em></h1>
          <p className="hero-description">
            Sebuah ekosistem pendidikan yang membuka ruang bagi rasa ingin tahu,
            karya, kolaborasi, dan martabat setiap pendidik.
          </p>
          <a className="text-link" href="#spaces">
            Lihat ruang LYCEUM <span aria-hidden="true">↘</span>
          </a>
        </div>
        <div className="hero-seal" aria-hidden="true">
          <div className="seal-ring">
            <span className="seal-star">✳</span>
            <span className="seal-word">LYCEUM</span>
            <span className="seal-year">LEARN · CREATE · GROW</span>
            <span className="seal-center">IX</span>
          </div>
        </div>
      </section>

      <section className="spaces-section" id="spaces">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR WORLD, YOUR JOURNEY</p>
            <h2>Ruang untuk bertumbuh</h2>
          </div>
          <p className="section-note">
            Ini adalah kerangka awal. Setiap ruang akan dibangun bertahap dan
            dihubungkan melalui fondasi bersama.
          </p>
        </div>
        <div className="space-grid">
          {spaces.map((space) => (
            <article className="space-card" key={space.number}>
              <span className="space-number">{space.number}</span>
              <h3>{space.title}</h3>
              <p>{space.description}</p>
              <span className="space-status">{space.status}</span>
            </article>
          ))}
        </div>
      </section>

      <footer className="footer">
        <span>LYCEUM | IX — Imperial Academy</span>
        <span>Human dignity. Lifelong learning. Meaningful creation.</span>
      </footer>
    </main>
  );
}
