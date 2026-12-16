import test from "node:test";
import assert from "node:assert/strict";
import {filterLearningExperiences,findLearningExperience,learningExperiences} from "../../src/shared/learning/catalog.ts";
test("learning catalog IDs are unique and every experience has complete guided steps",()=>{
 const ids=learningExperiences.map(x=>x.id);assert.equal(new Set(ids).size,ids.length);
 for(const x of learningExperiences){assert.ok(x.title.trim());assert.ok(x.summary.trim());assert.ok(x.durationMinutes>0);assert.ok(x.objectives.length>0);assert.ok(x.steps.length>=3);assert.ok(x.steps.every(s=>s.title&&s.body))}
});
test("catalog filters by module and case-insensitive search",()=>{
 assert.ok(filterLearningExperiences("academic").every(x=>x.moduleId==="academic"));
 assert.ok(filterLearningExperiences(null,"BERPIKIR KRITIS").some(x=>x.id==="berpikir-kritis"));
 assert.equal(filterLearningExperiences("faber","video").length,0);
});
test("all three spaces have sample experiences",()=>{for(const id of ["academic","faber","studio"])assert.ok(filterLearningExperiences(id).length>0)});
test("experience lookup returns exact matches only",()=>{assert.equal(findLearningExperience("tantangan-observasi")?.moduleId,"faber");assert.equal(findLearningExperience("unknown"),undefined)});
