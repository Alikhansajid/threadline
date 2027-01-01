import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";

// Only called by the disposable PostgreSQL harness. No URL, credentials or database CLI options.
export async function loadWorkspace(sessions) {
  const clients=sessions.map(s=>s.request);
  assert.equal(clients.length, 6);
  const routes = ["orders","orders?tab=active","orders?page=6","orders?q=hoodie","shipments?view=all","inquiries","inquiries?page=8","merchandising?tab=ta","merchandising?tab=sample","operations","progress",""];
  const sample = async (i, records) => {
    const route = routes[i%routes.length];
    const client = clients[(i+Math.floor(i/routes.length))%clients.length];
    const start=performance.now();
    try {
      const res=await client("/dashboard"+(route?"/"+route:""));
      const html=await res.text();
      if(res.status!==200 || html.includes('id="__next_error__"') || html.includes("NEXT_HTTP_ERROR_FALLBACK") || html.includes("Could not load merchandising data") || html.includes("SyntheticPO-other")) throw Error("bad response");
      records.push({route:route||"dashboard",ms:performance.now()-start,bytes:Buffer.byteLength(html)});
    } catch {records.push({route:route||"dashboard",failed:true,ms:performance.now()-start,bytes:0});}
  };
  const warm=[];
  for(let i=0;i<routes.length;i++)await sample(i,warm);
  console.log("warm failures",warm.filter(x=>x.failed).map(x=>x.route));
  const stats=rows=>{
    const times=rows.map(x=>x.ms).sort((a,b)=>a-b);
    const pct=p=>Math.round(times[Math.ceil(times.length*p)-1]);
    return {requests:rows.length, failures:rows.filter(x=>x.failed).length,p50:pct(.5),p95:pct(.95),p99:pct(.99),
      avgKiB:Math.round(rows.reduce((n,x)=>n+x.bytes,0)/rows.length/1024)};
  };
  const records=[];
  for (const concurrency of [4,12,24]){
    let i=0;
    const rows=[];
    const started=performance.now();
    await Promise.all(Array.from({length:concurrency},async()=>{
      while(i<routes.length*6) await sample(i++,rows);
    }));
    console.log(JSON.stringify({concurrency,...stats(rows),rps:+(rows.length*1000/(performance.now()-started)).toFixed(2)}));
    records.push(...rows);
    if(rows.filter(r=>r.failed).length>8)break;
  }
  for(const route of new Set(records.map(r=>r.route)))console.log(JSON.stringify({route,...stats(records.filter(r=>r.route===route))}));
  assert.equal(records.filter(r=>r.failed).length+warm.filter(r=>r.failed).length,0);
  const owner=sessions.find(s=>s.role==="owner").request;
  async function references(path,rx) {
    const response=await owner("/dashboard/"+path);
    assert.equal(response.status,200,path);
    const html=await response.text();
    assert(!html.includes('id="__next_error__"')&&!html.includes("SyntheticPO-other"),path);
    return new Set(html.match(rx));
  }
  for(const [path,rx] of [["orders",/TL-(?:DEMO|LOAD-\d+)-\d{3}/g],["inquiries",/LOAD-\d+/g]]) {
    const a=await references(path+"?page=5",rx),b=await references(path+"?page=6",rx);
    assert.equal(a.size,10,path+" page 5");
    assert.equal(b.size,10,path+" page 6");
    assert.equal(new Set([...a,...b]).size,20,path+" page overlap");
  }
  const found=await references("orders?q=TL-LOAD-19-099",/TL-(?:DEMO|LOAD-\d+)-\d{3}/g);
  assert.deepEqual([...found],["TL-LOAD-19-099"]);
  console.log("Order and inquiry page boundaries and full-dataset PO search passed");
}
