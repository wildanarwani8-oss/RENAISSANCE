export const spaces = [
  {
    id: "academic",
    number: "01",
    title: "Academic & Learning",
    description: "Ruang belajar, mengajar, dan bertumbuh bersama.",
    detail: "Fondasi akademik LYCEUM akan menghubungkan materi, kelas, pendidik, dan perjalanan belajar dalam satu pengalaman.",
    tag: "ACADEMIC",
    href: "/academic",
    availability: "preview",
  },
  {
    id: "faber",
    number: "02",
    title: "Faber Ludens",
    description: "Ruang eksplorasi, kreativitas, dan pengalaman belajar.",
    detail: "Belajar melalui rasa ingin tahu, permainan, eksperimen, dan karya yang bisa dibagikan.",
    tag: "CREATE & PLAY",
    href: "/faber",
    availability: "preview",
  },
  {
    id: "studio",
    number: "03",
    title: "Studio & Virtual Classroom",
    description: "Ruang produksi konten dan pembelajaran virtual.",
    detail: "Studio produksi pembelajaran digital, video edukasi, dan kelas virtual yang ringan diakses.",
    tag: "PRODUCTION",
    href: "/studio",
    availability: "preview",
  },
] as const;

export type SpaceId = (typeof spaces)[number]["id"];
