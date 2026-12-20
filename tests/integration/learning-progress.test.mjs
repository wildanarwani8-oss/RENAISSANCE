import test from "node:test";
import assert from "node:assert/strict";
import { createLearningProgressHandlers } from "../../src/modules/learning/progress.ts";
const userId="8c9f1a5e-73d2-4e71-9a61-5d4f6f3c2a10";
const principal={id:userId,roles:["learner"],attributes:{},identity:{subject:"subject-1",issuer:"https://identity.example",audience:"lyceum",issuedAt:1,expiresAt:9999999999,assuranceLevel:"standard",mfaVerified:false}};
function setup(){
 const records=new Map();
 const verifier={verify:async()=>principal};
 const store={list:async id=>[...records.values()].filter(x=>x.userId===id).map(({userId,...x})=>x),save:async input=>{records.set(input.userId+":"+input.experienceId,{...input,status:input.completed?"completed":"in_progress",completedAt:input.completed?"2026-12-15T00:00:00.000Z":null,updatedAt:"2026-12-15T00:00:00.000Z"});const {userId,...view}=records.get(input.userId+":"+input.experienceId);return view}};
 return {handlers:createLearningProgressHandlers({verifier,store}),records};
}
test("progress endpoints reject missing or unverified sessions",async()=>{
 const handlers=createLearningProgressHandlers({verifier:null,store:{list:async()=>[],save:async()=>{throw Error("must not write")}}});
 const get=await handlers.GET(new Request("https://lyceum.test/api/v1/learning/progress"));
 assert.equal(get.status,401);
 const put=await handlers.PUT(new Request("https://lyceum.test/api/v1/learning/progress",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({experienceId:"berpikir-kritis",currentStep:0})}));
 assert.equal(put.status,401);
});
test("temporary session verification failures are not misreported as signed-out",async()=>{
 const handlers=createLearningProgressHandlers({verifier:{verify:async()=>{throw Error("DATABASE_UNAVAILABLE")}},store:{list:async()=>[],save:async()=>{throw Error("must not write")}}});
 const get=await handlers.GET(new Request("https://lyceum.test/api/v1/learning/progress"));
 assert.equal(get.status,503);
 const put=await handlers.PUT(new Request("https://lyceum.test/api/v1/learning/progress",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({experienceId:"berpikir-kritis",currentStep:0})}));
 assert.equal(put.status,503);
});
test("authenticated learner can save and retrieve only their own progress",async()=>{
 const {handlers,records}=setup();
 const put=await handlers.PUT(new Request("https://lyceum.test/api/v1/learning/progress",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({experienceId:"berpikir-kritis",currentStep:1})}));
 assert.equal(put.status,200);assert.equal(records.size,1);
 const get=await handlers.GET(new Request("https://lyceum.test/api/v1/learning/progress"));
 const payload=await get.json();assert.equal(payload.data.items.length,1);assert.equal(payload.data.items[0].currentStep,1);
 assert.equal([...records.values()][0].userId,userId);
});
test("progress validation rejects unknown experiences, out-of-range steps and premature completion",async()=>{
 const {handlers}=setup();
 const send=body=>handlers.PUT(new Request("https://lyceum.test/api/v1/learning/progress",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}));
 assert.equal((await send({experienceId:"not-real",currentStep:0})).status,404);
 assert.equal((await send({experienceId:"berpikir-kritis",currentStep:99})).status,400);
 assert.equal((await send({experienceId:"berpikir-kritis",currentStep:0,completed:true})).status,400);
});
test("completion can only be recorded at the final step and can be reset",async()=>{
 const {handlers,records}=setup();
 const send=body=>handlers.PUT(new Request("https://lyceum.test/api/v1/learning/progress",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}));
 assert.equal((await send({experienceId:"berpikir-kritis",currentStep:3,completed:true})).status,200);
 assert.equal([...records.values()][0].status,"completed");
 assert.equal((await send({experienceId:"berpikir-kritis",currentStep:0,completed:false})).status,200);
 assert.equal([...records.values()][0].status,"in_progress");
});
test("malformed JSON and invalid identity IDs are rejected",async()=>{
 const malformed=createLearningProgressHandlers({verifier:{verify:async()=>principal},store:{list:async()=>[],save:async()=>{throw Error()} }});
 assert.equal((await malformed.PUT(new Request("https://lyceum.test",{method:"PUT",body:"{"}))).status,400);
 const invalid=createLearningProgressHandlers({verifier:{verify:async()=>({...principal,id:"not-a-uuid"})},store:{list:async()=>[],save:async()=>{throw Error()}}});
 assert.equal((await invalid.GET(new Request("https://lyceum.test"))).status,401);
});
