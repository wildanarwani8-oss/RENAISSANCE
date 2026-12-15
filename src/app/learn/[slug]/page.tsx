import Link from "next/link";
import {notFound} from "next/navigation";
import {findLearningExperience,learningExperiences} from "@/shared/learning/catalog";
import ExperiencePlayer from "./experience-player";
export const dynamicParams=false;
export function generateStaticParams(){return learningExperiences.map(({id})=>({slug:id}))}
export default async function ExperiencePage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params,experience=findLearningExperience(slug);if(!experience)notFound();
 return <main className="learning-page"><header className="learning-topbar"><Link href="/learn" className="learning-brand">LYCEUM <i>|</i> IX</Link><Link href="/learn" className="learning-back">← Katalog</Link></header>
 <section className="experience-intro"><p className="eyebrow">{experience.moduleId.toUpperCase()} · {experience.type.toUpperCase()}</p><h1>{experience.title}</h1><p>{experience.summary}</p><div className="experience-facts"><span>{experience.durationMinutes} menit</span><span>{experience.level}</span><span>{experience.steps.length} tahap</span></div></section>
 <section className="objectives-panel"><h2>Setelah belajar, kamu diharapkan mampu:</h2><ul>{experience.objectives.map(x=><li key={x}>{x}</li>)}</ul></section>
 <ExperiencePlayer title={experience.title} steps={experience.steps}/><p className="progress-disclaimer">Progres hanya tersimpan selama halaman terbuka. Penyimpanan akun menunggu integrasi identitas dan database.</p></main>
}