import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { EMPTY_PACKAGING_BRIEF } from "@/lib/packaging";
const root=await mkdtemp(path.join(os.tmpdir(),"oas-packaging-tests-"));
process.env.DATA_ROOT=root;
const {admitPackaging,loadPackaging,listPackaging,packagingId,submitPackaging}=await import('./packaging');
const {DATA_ROOT}=await import('./config');assert.equal(DATA_ROOT,root);
delete process.env.BLOB_READ_WRITE_TOKEN;
const visitor={id:'c6d9c572-ad5f-4cfb-b693-430a71133690',ipHash:'test'};
const requestKey=randomUUID();
const brief={...EMPTY_PACKAGING_BRIEF,brandName:'Fieldwork',productName:'Hand wash',description:'A citrus hand wash refill.'};
test('concurrent retries admit one immutable concept and retain its request identity',async()=>{
 const input={requestKey,brief,direction:'essential'};
 const results=await Promise.all([admitPackaging(visitor,input),admitPackaging(visitor,input)]);
 assert.equal(results[0].id,results[1].id);assert.equal(results[0].id,packagingId(visitor.id,requestKey));
 assert.equal((await listPackaging(visitor.id)).length,1);
 const replay=await admitPackaging(visitor,{...input,brief:{...brief,productName:'Different body on retry'}});
 assert.equal(replay.brief.productName,'Hand wash');
});
test('another visitor cannot read, refine, or reference someone else\'s concept',async()=>{
 const concept=await admitPackaging(visitor,{requestKey,brief,direction:'essential'});
 assert.equal(await loadPackaging('someone-else',concept.id),null);
 assert.equal((await listPackaging('someone-else')).length,0);
 await assert.rejects(admitPackaging({id:'someone-else',ipHash:'other'},{requestKey,parentId:concept.id,feedback:'Make it red'}),/workspace/);
 await assert.rejects(admitPackaging(visitor,{requestKey:randomUUID(),direction:'material',brief:{...brief,referenceId:'677e8a50-aeb9-4e2f-a439-240dc195f938'}}),/reference image/);
});
test('unknown or unfinished concepts cannot be refined',async()=>{
 const concept=await admitPackaging(visitor,{requestKey,brief,direction:'essential'});
 await assert.rejects(admitPackaging(visitor,{requestKey:randomUUID(),parentId:concept.id,feedback:'Larger type'}),/finished/);
});
test('missing concepts do not invoke a provider',async()=>{
 const fetch=globalThis.fetch;globalThis.fetch=async()=>{throw Error('Unexpected provider request')};
 try{await submitPackaging(visitor.id,'677e8a50-aeb9-4e2f-a439-240dc195f938');}finally{globalThis.fetch=fetch;}
});
test.after(async()=>{await rm(root,{recursive:true,force:true})});
