import Link from "next/link";
import { notFound } from "next/navigation";
import { spaces } from "@/shared/modules/catalog";

export const dynamicParams = false;

export function generateStaticParams() {
  return spaces.map(({ id }) => ({ space: id }));
}

export default async function SpacePage({
  params,
}: {
  params: Promise<{ space: string }>;
}) {
  const { space } = await params;
  const selected = spaces.find((item) => item.id === space);
  if (!selected) notFound();

  return (
    <main className="destination-page">
      <div className="destination-panel">
        <p className="eyebrow">LYCEUM | IX · RUANG {selected.number}</p>
        <h1>{selected.title}</h1>
        <p>{selected.description}</p>
        <div className="destination-status">PREVIEW · RUANG SUDAH TERDAFTAR</div>
        <p className="destination-detail">
          {selected.detail} Fitur pembelajaran dan data operasional ruang ini
          akan diaktifkan bertahap setelah fondasi modul siap.
        </p>
        <Link className="primary-link" href={`/learn?module=${selected.id}`}>Jelajahi materi ruang ini <span>↗</span></Link><Link className="learning-back destination-back" href="/">Kembali ke beranda</Link>
      </div>
    </main>
  );
}
