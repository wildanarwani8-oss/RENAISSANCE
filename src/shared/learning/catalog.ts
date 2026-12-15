export type LearningModuleId = "academic" | "faber" | "studio";
export interface LearningStep { readonly title: string; readonly body: string }
export interface LearningExperience {
  readonly id: string; readonly moduleId: LearningModuleId; readonly type: "lesson" | "challenge" | "video";
  readonly title: string; readonly summary: string; readonly level: "Pemula" | "Menengah";
  readonly durationMinutes: number; readonly objectives: readonly string[]; readonly steps: readonly LearningStep[];
}
export const learningExperiences: readonly LearningExperience[] = [
  { id:"berpikir-kritis",moduleId:"academic",type:"lesson",title:"Berpikir Kritis dalam Kehidupan Sehari-hari",summary:"Memeriksa informasi, alasan, dan bukti sebelum mengambil kesimpulan.",level:"Pemula",durationMinutes:12,objectives:["Membedakan fakta dan opini","Mengajukan pertanyaan tepat","Menilai alasan berdasarkan bukti"],steps:[
    {title:"Mulai dari pertanyaan",body:"Saat menerima klaim, tanyakan apa sebenarnya yang sedang dikatakan sebelum percaya atau menolaknya."},
    {title:"Pisahkan fakta dan opini",body:"Fakta dapat diperiksa melalui bukti. Opini menyatakan penilaian atau sudut pandang."},
    {title:"Cari bukti dan konteks",body:"Periksa sumber, waktu, konteks, serta bukti lain yang mendukung atau bertentangan."},
    {title:"Simpulkan dengan terbuka",body:"Buat kesimpulan sebanding dengan bukti. Jika informasi belum cukup, akui bahwa kamu belum tahu."}
  ]},
  { id:"peta-tujuan-belajar",moduleId:"academic",type:"lesson",title:"Membuat Peta Tujuan Belajar",summary:"Ubah keinginan belajar menjadi tujuan kecil yang terukur.",level:"Pemula",durationMinutes:10,objectives:["Menentukan tujuan belajar","Memecah tujuan menjadi langkah kecil","Mengenali bukti kemajuan"],steps:[
    {title:"Pilih satu tujuan",body:"Tentukan satu kemampuan spesifik yang ingin kamu kuasai."},{title:"Tentukan ukuran berhasil",body:"Pikirkan bukti yang bisa diamati, seperti menjelaskan konsep dengan kata sendiri."},{title:"Susun langkah kecil",body:"Bagi tujuan menjadi kegiatan singkat yang bisa dilakukan konsisten."},{title:"Tinjau dan sesuaikan",body:"Periksa kemajuan. Pecah langkah menjadi lebih kecil jika terasa berat."}
  ]},
  { id:"tantangan-observasi",moduleId:"faber",type:"challenge",title:"Tantangan: Amati Hal di Sekitarmu",summary:"Latih rasa ingin tahu dengan mengamati benda dan menemukan pertanyaan baru.",level:"Pemula",durationMinutes:8,objectives:["Melatih pengamatan","Mencatat detail","Membuat pertanyaan eksplorasi"],steps:[
    {title:"Pilih satu benda",body:"Pilih benda sederhana di dekatmu. Amati bentuk, bahan, warna, dan fungsinya."},{title:"Catat tiga detail",body:"Tuliskan tiga hal yang benar-benar kamu lihat, bukan dugaan."},{title:"Buat pertanyaan",body:"Tuliskan dua hal yang ingin kamu ketahui lebih jauh."},{title:"Rancang eksperimen",body:"Pilih satu pertanyaan dan pikirkan cara aman untuk menyelidikinya."}
  ]},
  { id:"cerita-dari-benda",moduleId:"faber",type:"challenge",title:"Kreasi: Cerita dari Sebuah Benda",summary:"Bangun cerita pendek dengan menjadikan benda sehari-hari sebagai tokoh.",level:"Pemula",durationMinutes:15,objectives:["Mengembangkan imajinasi","Menyusun alur","Mengekspresikan ide"],steps:[
    {title:"Pilih tokoh",body:"Ambil satu benda di sekitarmu. Bayangkan benda itu memiliki misi."},{title:"Temukan masalah",body:"Tentukan tantangan yang harus dihadapi tokoh."},{title:"Bangun perjalanan",body:"Ceritakan upaya tokoh menyelesaikan masalah dan berikan satu kejutan."},{title:"Tutup dengan makna",body:"Akhiri cerita dengan pesan atau pertanyaan untuk pembaca."}
  ]},
  { id:"video-belajar-efektif",moduleId:"studio",type:"video",title:"Belajar Efektif dari Video",summary:"Gunakan video sebagai bahan belajar aktif, bukan sekadar tontonan.",level:"Pemula",durationMinutes:9,objectives:["Menentukan tujuan menonton","Mencatat gagasan utama","Menguji pemahaman"],steps:[
    {title:"Tentukan tujuan",body:"Sebelum menonton, tuliskan satu hal yang ingin kamu pahami."},{title:"Tonton dengan jeda",body:"Berhenti setelah bagian penting dan ringkas gagasan dengan bahasamu."},{title:"Uji pemahaman",body:"Jelaskan isi video tanpa melihat catatan dan tandai bagian yang belum jelas."},{title:"Tindak lanjuti",body:"Cari contoh nyata atau latihan untuk menerapkan ide yang dipelajari."}
  ]},
  { id:"naskah-video-edukasi",moduleId:"studio",type:"lesson",title:"Menyusun Naskah Video Edukasi",summary:"Rancang video pendek dengan tujuan, alur, dan pesan yang jelas.",level:"Menengah",durationMinutes:14,objectives:["Menentukan audiens","Menyusun alur video","Menulis penutup"],steps:[
    {title:"Kenali audiens",body:"Tentukan siapa yang akan menonton dan pengetahuan awal mereka."},{title:"Rumuskan satu pesan",body:"Pilih satu gagasan utama agar video tidak melebar."},{title:"Susun tiga bagian",body:"Buka dengan masalah, jelaskan inti, lalu tutup dengan rangkuman."},{title:"Baca dengan lantang",body:"Pastikan kalimat alami, mudah dipahami, dan sesuai durasi."}
  ]}
];
export function filterLearningExperiences(moduleId?:string|null,query?:string|null):readonly LearningExperience[]{
 const q=query?.trim().toLocaleLowerCase("id-ID")??"";
 return learningExperiences.filter(item=>{
  if(moduleId&&item.moduleId!==moduleId)return false;
  return !q||[item.title,item.summary,item.moduleId,...item.objectives].join(" ").toLocaleLowerCase("id-ID").includes(q);
 });
}
export function findLearningExperience(id:string){return learningExperiences.find(item=>item.id===id)}
