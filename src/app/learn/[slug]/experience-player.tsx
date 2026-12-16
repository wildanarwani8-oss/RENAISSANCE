"use client";
import {useEffect,useState} from "react";
type Step={title:string;body:string};
type StoredProgress={experienceId:string;currentStep:number;status:"in_progress"|"completed"};
type ProgressPayload={ok:boolean;data?:{items:StoredProgress[]}};
export default function ExperiencePlayer({experienceId,title,steps}:{experienceId:string;title:string;steps:readonly Step[]}){
 const [index,setIndex]=useState(0),[finished,setFinished]=useState(false),[auth,setAuth]=useState<"checking"|"authenticated"|"signed-out"|"unavailable">("checking"),[saveState,setSaveState]=useState<"idle"|"saving"|"saved"|"error">("idle"),[ready,setReady]=useState(false);
 const progress=finished?100:Math.round(((index+1)/steps.length)*100),step=steps[index];
 useEffect(()=>{const controller=new AbortController();
  fetch("/api/v1/learning/progress",{cache:"no-store",signal:controller.signal}).then(async response=>{
   if(response.status===401){setAuth("signed-out");setReady(true);return null}
   if(!response.ok)throw Error("progress_load_failed");
   return response.json() as Promise<ProgressPayload>;
  }).then(payload=>{if(!payload)return;if(!payload.ok||!payload.data)throw Error("progress_payload_invalid");
   setAuth("authenticated");const saved=payload.data.items.find(item=>item.experienceId===experienceId);
   if(saved){setIndex(saved.currentStep);setFinished(saved.status==="completed")}setReady(true);
  }).catch(error=>{if(error instanceof Error&&error.name==="AbortError")return;setAuth("unavailable");setReady(true)});
  return()=>controller.abort();
 },[experienceId]);
 useEffect(()=>{if(!ready||auth!=="authenticated")return;const controller=new AbortController();setSaveState("saving");
  fetch("/api/v1/learning/progress",{method:"PUT",headers:{"Content-Type":"application/json"},signal:controller.signal,body:JSON.stringify({experienceId,currentStep:index,completed:finished})})
   .then(response=>{if(!response.ok)throw Error("progress_save_failed");setSaveState("saved")})
   .catch(error=>{if(error instanceof Error&&error.name==="AbortError")return;setSaveState("error")});
  return()=>controller.abort();
 },[auth,experienceId,finished,index,ready]);
 const reset=()=>{setIndex(0);setFinished(false)};
 return <section className="player-panel" aria-label="Pemutar pengalaman belajar"><div className="player-heading"><span>PERJALANAN BELAJAR</span><span>{finished?"SELESAI":`TAHAP ${index+1} DARI ${steps.length}`}</span></div>
 <div className="progress-track" role="progressbar" aria-label="Progres belajar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{width:`${progress}%`}}/></div>
 {finished?<div className="completion-state" role="status"><span className="completion-mark" aria-hidden="true">✓</span><h2>Pengalaman selesai!</h2><p>Kamu telah menyelesaikan “{title}”. Coba rangkum satu hal baru yang kamu pelajari.</p><button type="button" className="player-primary" onClick={reset}>Ulangi pengalaman</button></div>:
 <><p className="step-kicker">LANGKAH {index+1}</p><h2 className="step-title">{step.title}</h2><p className="step-body">{step.body}</p><div className="player-actions"><button type="button" className="player-secondary" onClick={()=>setIndex(v=>Math.max(0,v-1))} disabled={index===0}>Sebelumnya</button><button type="button" className="player-primary" onClick={()=>index===steps.length-1?setFinished(true):setIndex(v=>Math.min(steps.length-1,v+1))}>{index===steps.length-1?"Selesaikan":"Tahap berikutnya"} →</button></div></>}
 <p className="progress-disclaimer" role="status">{auth==="checking"?"Memeriksa sesi…":auth==="signed-out"?"Masuk untuk menyimpan progres ke akun.":auth==="unavailable"?"Penyimpanan progres belum tersedia. Progres sesi ini tetap berjalan.":saveState==="saving"?"Menyimpan progres…":saveState==="saved"?"Progres tersimpan ke akun.":saveState==="error"?"Progres belum tersimpan. Coba lanjutkan lagi.":"Progres belajar"}</p>
 </section>
}
