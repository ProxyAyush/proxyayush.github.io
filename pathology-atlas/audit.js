"use strict";
const get = id => document.getElementById(id);
const fmtNumber = n => n.toLocaleString("en-US");
const audit = window.FEED_AUDIT;
const fields = [
  ["structured_reference","Structured references",256], ["primary_pmcid","Primary PMCID",128],
  ["abstract","Abstract",8], ["author_affiliation","Author affiliation",16], ["primary_doi","Primary DOI",64],
  ["mesh_descriptor","MeSH descriptor",32], ["title","Article title",4], ["language","Language",512]
];
function make(tag,text) {
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
}
function pubmed(id,label) {
  const a=make("a",label);
  a.href="https://pubmed.ncbi.nlm.nih.gov/"+id+"/";
  return a;
}
let page=0;
const candidates=[...window.EGFR_RECORDS].sort((a,b)=>Number(b[2])-Number(a[2]) || Number(b[0])-Number(a[0]));
function showPapers() {
  const term=get("q").value.trim().toLowerCase();
  const subset=get("subset").value;
  const rows=candidates.filter(row=>{
    const allowed={all:true,new:!row[4],old:row[4],india:row[5],lucknow:row[6]};
    return allowed[subset] && row.slice(0,4).some(s=>s.toLowerCase().includes(term));
  });
  const start=page*8;
  const visible=rows.slice(start,start+8);
  get("papers-list").start=start+1;
  get("papers-list").replaceChildren(...visible.map(row=>{
    const li=document.createElement("li");
    li.append(pubmed(row[0],row[1]),make("small",[row[2],row[3],"PMID "+row[0],row[4]?"Original atlas":"Additional citation",row[7]?"Retracted publication":""].filter(Boolean).join(" · ")));
    return li;
  }));
  get("count").textContent=rows.length ? (start+1)+"–"+(start+visible.length)+" of "+fmtNumber(rows.length)+" papers" : "No papers match this search.";
  get("back").disabled=!page;
  get("next").disabled=start+8>=rows.length;
}
get("q").addEventListener("input",()=>{page=0;showPapers();});
get("subset").addEventListener("change",()=>{page=0;showPapers();});
get("back").onclick=()=>{page--;showPapers();};
get("next").onclick=()=>{page++;showPapers();};
showPapers();
for(const key of Object.keys(audit.publication_year_strata)){
  const labels={"1-1979":"Before 1980","2027-65535":"2027 or later (issue year)"};
  get("period").add(new Option(labels[key]||key, key));
}
function showFields(){
  const stats=audit.publication_year_strata[get("period").value]||audit.latest_records;
  get("denom").textContent=fmtNumber(stats.records)+" citation records in this period";
  get("missing").replaceChildren(...fields.map(([key,label])=>{
    const tr=document.createElement("tr"), n=stats.missing[key];
    tr.append(make("td",label),make("td",fmtNumber(n)),make("td",stats.records?(100*n/stats.records).toFixed(1)+"%":"—"));
    return tr;
  }));
}
get("period").onchange=showFields;showFields();
let archive, cachedBlock, cachedNumber, requestNumber=0;
async function readBlock(number){
  if(cachedNumber===number)return cachedBlock;
  const [start,size]=window.PMID_BLOCKS[number];
  let part;
  if(archive)part=archive.slice(start,start+size);
  else {
    const response=await fetch("audit/pubmed-field-index.zip",{headers:{Range:"bytes="+start+"-"+(start+size-1)}});
    if(!response.ok)throw new Error("Download failed");
    const blob=await response.blob();
    if(response.status===206)part=blob;
    else {archive=blob;part=archive.slice(start,start+size);}
  }
  const bytes=new Uint8Array(await new Response(part.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  if(bytes.length!==4000000)throw new Error("Incomplete field index");
  cachedNumber=number;cachedBlock=bytes;return bytes;
}
get("lookup").addEventListener("submit",async event=>{
  event.preventDefault();
  const seq=++requestNumber, id=Number(get("pmid").value.trim()), result=get("lookup-result");
  if(!Number.isSafeInteger(id)||id<1)return;
  result.textContent="Checking the December 2 snapshot…";
  try{
    const n=Math.floor(id/1000000), k=id%1000000;
    const bytes=window.PMID_BLOCKS[n] ? await readBlock(n) : null;
    if(seq!==requestNumber)return;
    const mask=bytes ? bytes[2000000+k]+256*bytes[3000000+k] : 0;
    if(!(mask&1)){result.textContent="PMID "+id+" is absent from this bulk snapshot.";return;}
    const year=bytes[k]+256*bytes[1000000+k];
    result.replaceChildren(pubmed(id,"PMID "+id+" · "+(year||"Year unavailable")));
    for(const present of [true,false]){
      const labels=fields.filter(([, ,bit])=>Boolean(mask&bit)===present).map(([,name])=>name);
      result.append(make("p",(present?"Present fields: ":"Missing fields: ")+(labels.join(", ")||"none")+"."));
    }
    if(mask&1024)result.append(make("p","NLM labels this record as a retracted publication."));
  }catch{if(seq===requestNumber)result.textContent="The index could not be read. Retry, or download the complete PMID field index below.";}
});
