import LearningCatalog from "./learning-catalog";
export default async function LearningPage({searchParams}:{searchParams:Promise<{module?:string}>}){
 const params=await searchParams;
 return <LearningCatalog initialModuleId={params.module??"all"}/>;
}