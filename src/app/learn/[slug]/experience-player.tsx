"use client";
import {useState} from "react";
type Step={title:string;body:string};
export default function ExperiencePlayer({title,steps}:{title:string;steps:readonly Step[]}){
 const [index,setIndex]=useState(0),[finished,setFinished]=useState(false),progress=finished?100:Math.round(((index+1)/steps.length)*100),step=steps[index];
 const reset=()=>{setIndex(0);setFinished(false)};
 return <section className="player-panel" aria-label="Pemutar pengalaman belajar"><div className="player-heading"><span>PERJALANAN BELAJAR</span><span>{finished?"SELESAI":`TAHAP ${index+1} DARI ${steps.length}`}</span></div>
 <div className="progress-track" role="progressbar" aria-label="Progres belajar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{width:`${progress}%`}}/></div>
 {finished?<div className="completion-state" role="status"><span className="completion-mark" aria-hidden="true">✓</span><h2>Pengalaman selesai!</h2><p>Kamu telah menyelesaikan “{title}”. Coba rangkum satu hal baru yang kamu pelajari.</p><button type="button" className="player-primary" onClick={reset}>Ulangi pengalaman</button></div>:
 <><p className="step-kicker">LANGKAH {index+1}</p><h2 className="step-title">{step.title}</h2><p className="step-body">{step.body}</p><div className="player-actions"><button type="button" className="player-secondary" onClick={()=>setIndex(v=>Math.max(0,v-1))} disabled={index===0}>Sebelumnya</button><button type="button" className="player-primary" onClick={()=>index===steps.length-1?setFinished(true):setIndex(v=>v+1)}>{index===steps.length-1?"Selesaikan":"Tahap berikutnya"} →</button></div></>}
 </section>
}