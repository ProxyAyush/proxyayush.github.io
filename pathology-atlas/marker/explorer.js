"use strict";
const cohorts=window.MARKER;
const stages=["Discovery 1","Discovery 2","First replication","Larger replication"];
const el=id=>document.getElementById(id);
const svgNS="http://www.w3.org/2000/svg";
const num=(v,n=2)=>Number(v).toFixed(n);
function svgNode(tag,attrs,text){
  const n=document.createElementNS(svgNS,tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
  if(text!==undefined)n.textContent=text;
  return n;
}
function current(){return cohorts.find(c=>c.id===el("cohort").value);}
function sampleRows(){return current().samples.filter(s=>el("variant").value==="all"||s.conventional);}
function showSpecimen(id){
  const s=current().samples.find(s=>s.id===id);
  if(!s)return;
  el("specimen").value=id;
  const a=document.createElement("a");a.textContent=s.id;a.href="https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc="+s.id;
  el("details").replaceChildren(a,document.createTextNode(" · "+(s.malignant?"Carcinoma":"Adenoma")+" · "+num(s[el("measure").value],3)));
  document.querySelectorAll(".mark").forEach(node=>{
    node.setAttribute("stroke",node.dataset.id===id?"white":"#0b1018");
    node.setAttribute("stroke-width",node.dataset.id===id?"2.5":"1");
  });
}
function render(){
  const c=current(),key=el("measure").value,raw=key==="raw",rows=sampleRows();
  const summary=c.stats.find(s=>s.subset===el("variant").value && (s.signal==="THBD")===raw);
  const auc=Number(summary.AUC);
  el("auc").textContent=num(auc);
  el("interval").textContent=c.id==="15045"&&raw?"Complete separation among 12 specimens. The bootstrap cannot capture uncertainty here.":"95% bootstrap interval "+num(summary.bootstrap_lo)+"–"+num(summary.bootstrap_hi);
  el("interpret").textContent="A randomly chosen carcinoma ranks below a randomly chosen adenoma in "+num(auc*100,0)+"% of cross-diagnosis pairs, counting ties as half.";
  el("axis-note").textContent=raw?"Vertical positions use this platform’s reported expression scale. Compare the diagnoses within each cohort.":"Vertical positions show residual expression after adjustment for the cohort’s endothelial proxy (available PECAM1 and VWF transcripts). This exploratory adjustment cannot identify the cell of origin.";
  el("plot-title").textContent=(raw?"THBD expression":"Vascular-adjusted THBD")+" · GSE"+c.id;
  const previous=el("specimen").value;
  el("specimen").replaceChildren(...rows.map(s=>new Option(s.id,s.id)));
  const pane=el("distribution");
  const W=Math.max(260,Math.floor(pane.getBoundingClientRect().width)),H=W<420?320:355;
  const left=52,right=W-14,top=24,bottom=H-45;
  const svg=svgNode("svg",{viewBox:"0 0 "+W+" "+H,role:"group","aria-label":"THBD values by diagnosis in GSE"+c.id});
  const v=rows.map(s=>s[key]),min=Math.min(...v),max=Math.max(...v),pad=(max-min)*.10||1,lo=min-pad,hi=max+pad;
  const py=value=>bottom-(value-lo)/(hi-lo)*(bottom-top);
  for(let i=0;i<=4;i++){
    const val=lo+i*(hi-lo)/4,y=py(val);
    svg.append(svgNode("line",{x1:left,x2:right,y1:y,y2:y,stroke:"#293a4d","stroke-dasharray":"3 5"}),svgNode("text",{x:left-6,y:y+4,"text-anchor":"end",fill:"#bcc9d8","font-size":12},num(val,1)));
  }
  for(const [j,label,color] of [[0,"Adenoma","#75ead1"],[1,"Carcinoma","#ffb776"]]){
    const group=rows.filter(s=>Number(s.malignant)===j).sort((a,b)=>a[key]-b[key]);
    const cx=left+(right-left)*(j===0?.26:.74),placed=[];
    const median=(group[Math.floor((group.length-1)/2)][key]+group[Math.floor(group.length/2)][key])/2;
    group.forEach(s=>{
      const y=py(s[key]);let offset=0;
      for(let step=0;step<40;step++){
        offset=(step%2===1?1:-1)*Math.ceil(step/2)*5.2;
        if(placed.every(p=>Math.hypot(p.x-offset,p.y-y)>=11))break;
      }
      placed.push({x:offset,y});
      const x=cx+offset;
      const dot=j?svgNode("path",{d:'M '+x+' '+(y-6)+' l 6 6 -6 6 -6 -6 Z'}):svgNode("circle",{cx:x,cy:y,r:5.2});
      dot.setAttribute("class","mark");dot.dataset.id=s.id;dot.setAttribute("fill",color);dot.setAttribute("opacity",".93");
      dot.append(svgNode("title",{},s.id+" · "+label+" · "+num(s[key],3)));
      dot.addEventListener("click",()=>showSpecimen(s.id));svg.append(dot);
    });
    for(const [width,stroke] of [[5,"#0b1018"],[2,"#f2f6fb"]])svg.append(svgNode("line",{x1:cx-22,x2:cx+22,y1:py(median),y2:py(median),"stroke-width":width,stroke,"pointer-events":"none"}));
    svg.append(svgNode("text",{x:cx,y:H-17,"text-anchor":"middle",fill:color,"font-size":13},label+" · "+group.length));
  }
  pane.replaceChildren(svg);
  showSpecimen(rows.some(s=>s.id===previous)?previous:rows[0].id);
}
function choose(id){
  el("cohort").value=id;el("variant").value="all";el("variant-control").hidden=id!=="82208";render();
}
cohorts.forEach((c,i)=>el("cohort").add(new Option(stages[i]+" · GSE"+c.id,c.id)));
el("cohort").onchange=()=>choose(el("cohort").value);
el("measure").onchange=render;el("variant").onchange=render;el("specimen").onchange=()=>showSpecimen(el("specimen").value);
const legend=document.createElement("div");legend.className="key";legend.innerHTML="<b>● THBD alone</b><em>◆ After adjustment</em><span>Scale from 0.50 to 1.00 AUC</span>";el("comparison").append(legend);
cohorts.forEach((c,i)=>{
  const [raw,adj]=c.stats.filter(s=>s.subset==="all").map(s=>Number(s.AUC));
  const row=document.createElement("div");row.className="compare-row";
  const btn=document.createElement("button");btn.textContent=stages[i];btn.onclick=()=>{choose(c.id);el("specimens").scrollIntoView();};
  const track=document.createElement("div");track.className="track";track.setAttribute("aria-hidden","true");
  const x=v=>(v-.5)*200;
  for(const [tag,pos,w] of [["i",Math.min(raw,adj),Math.abs(raw-adj)*200],["b",raw],["em",adj]]){
    const mark=document.createElement(tag);mark.style.left=x(pos)+"%";if(w!==undefined)mark.style.width=w+"%";track.append(mark);
  }
  const pair=document.createElement("span");pair.className="pair";pair.textContent=num(raw)+" → "+num(adj);row.append(btn,track,pair);el("comparison").append(row);
});
choose("82208");
let lastWidth=0;
new ResizeObserver(entries=>{const width=Math.floor(entries[0].contentRect.width);if(width!==lastWidth){lastWidth=width;render();}}).observe(el("distribution"));
