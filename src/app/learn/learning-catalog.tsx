"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {filterLearningExperiences} from "@/shared/learning/catalog";
type Item={id:string;moduleId:"academic"|"faber"|"studio";type:"lesson"|"challenge"|"video";title:string;summary:string;level:string;durationMinutes:number};
type Payload={ok:boolean;data?:{items:Item[];total:number}};
const filters=[{id:"all",label:"Semua ruang"},{id:"academic",label:"Academic"},{id:"faber",label:"Faber Ludens"},{id:"studio",label:"Studio"}];
const names:Record<string,string>={academic:"Academic & Learning",faber:"Faber Ludens",studio:"Studio & Virtual Classroom"};
export default function LearningCatalog({initialModuleId}:{initialModuleId:string}){
 const [moduleId,setModuleId]=useState(filters.some(x=>x.id===initialModuleId)?initialModuleId:"all"),[query,setQuery]=useState(""),[items,setItems]=useState<Item[]>([]),[state,setState]=useState<"loading"|"ready"|"error">("loading"),[offline,setOffline]=useState(false);
 useEffect(()=>{const controller=new AbortController(),params=new URLSearchParams();if(moduleId!=="all")params.set("module",moduleId);if(query.trim())params.set("q",query.trim());setState("loading");
 fetch(`/api/v1/learning/experiences?${params}`,{cache:"no-store",signal:controller.signal}).then(async r=>{if(!r.ok)throw Error("Catalog request failed");return r.json() as Promise<Payload>}).then(p=>{if(!p.ok||!p.data)throw Error("Invalid catalog response");setItems(p.data.items);setOffline(false);setState("ready")}).catch((e:unknown)=>{if(e instanceof Error&&e.name==="AbortError")return;const local=filterLearningExperiences(moduleId==="all"?undefined:moduleId,query).map(({id,moduleId,type,title,summary,level,durationMinutes})=>({id,moduleId,type,title,summary,level,durationMinutes}));setItems(local);setOffline(true);setState("ready")});
 return()=>controller.abort()},[moduleId,query]);
 return <main className="learning-page">
  <header className="learning-topbar"><Link href="/" className="learning-brand">LYCEUM <i>|</i> IX</Link><Link href="/" className="learning-back">← Beranda</Link></header>
  <section className="learning-intro"><p className="eyebrow">LEARN · CREATE · GROW</p><h1>Jelajahi pengalaman belajar.</h1><p>Pilih materi, tantangan, atau panduan produksi. Setiap pengalaman dirancang untuk dipelajari bertahap.</p><span className="sample-note">KATALOG CONTOH · PROGRES BELUM TERSIMPAN KE AKUN</span></section>
  <section className="catalog-controls" aria-label="Pencarian dan filter materi"><label className="catalog-search"><span>Cari pengalaman belajar</span><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Contoh: berpikir kritis…" maxLength={100}/></label>
   <div className="catalog-filters" aria-label="Filter ruang">{filters.map(x=><button key={x.id} type="button" className={moduleId===x.id?"filter-chip selected":"filter-chip"} aria-pressed={moduleId===x.id} onClick={()=>setModuleId(x.id)}>{x.label}</button>)}</div>
  </section>
  <section className="experience-results" aria-live="polite">{offline&&<p className="catalog-message">Katalog lokal aktif: materi tetap tersedia saat koneksi terputus. Progres belajar belum disinkronkan ke cloud.</p>}<div className="results-heading"><h2>Pengalaman belajar</h2>{state==="ready"&&<span>{items.length} materi</span>}</div>
   {state==="loading"&&<p className="catalog-message">Memuat katalog…</p>}{state==="error"&&<p className="catalog-message" role="alert">Katalog belum dapat dimuat. Periksa koneksi lalu coba lagi.</p>}{state==="ready"&&items.length===0&&<p className="catalog-message">Belum ada materi yang cocok. Coba kata kunci atau filter lain.</p>}
   {state==="ready"&&items.length>0&&<div className="experience-grid">{items.map(x=><article className="experience-card" key={x.id}><div className="experience-meta"><span>{names[x.moduleId]}</span><span>{x.durationMinutes} menit</span></div><span className="experience-type">{x.type==="lesson"?"PELAJARAN":x.type==="challenge"?"TANTANGAN":"PANDUAN VIDEO"}</span><h3>{x.title}</h3><p>{x.summary}</p><div className="experience-footer"><span>{x.level}</span><Link href={`/learn/${x.id}`}>Mulai belajar ↗</Link></div></article>)}</div>}
  </section><footer className="learning-footer">LYCEUM | IX · Imperial Academy</footer>
 </main>
}