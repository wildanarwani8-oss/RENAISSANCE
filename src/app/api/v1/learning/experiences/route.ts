import { filterLearningExperiences } from "@/shared/learning/catalog";
import { apiFailure, apiSuccess } from "@/shared/api/response";
const MODULES = new Set(["academic","faber","studio"]);
export function GET(request:Request):Response{
 const url=new URL(request.url),moduleId=url.searchParams.get("module"),q=url.searchParams.get("q");
 if(moduleId&&!MODULES.has(moduleId))return apiFailure("BAD_REQUEST","Filter modul tidak dikenal.",{status:400,details:{field:"module"}});
 if(q&&q.length>100)return apiFailure("BAD_REQUEST","Pencarian maksimal 100 karakter.",{status:400,details:{field:"q"}});
 const items=filterLearningExperiences(moduleId,q).map(({id,moduleId,type,title,summary,level,durationMinutes})=>({id,moduleId,type,title,summary,level,durationMinutes}));
 return apiSuccess({items,total:items.length});
}