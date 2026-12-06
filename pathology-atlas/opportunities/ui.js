/* The data file contains publication metadata and precomputed forecasts only. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const data = window.OPP;
  if (!data || !data.rows?.length) {
    byId('load-error').hidden = false;
    return;
  }
  const {diseases, markers, rows, edges, pcr, stats} = data;
  const screen = window.OPP_SCREEN || {};
  const integer = new Intl.NumberFormat('en');
  const num = n => integer.format(n);
  const percent = n => (100 * n).toFixed(n > 0 && n < .001 ? 2 : 1) + '%';
  const size = 12;
  const state = {rank: 0, page: 0, selected: [], yaw: 0, pitch: 0};
  const key = r => r[0] + ',' + r[1];
  const ranked = rows.map((_, i) => i);
  const maxForecast = Math.max(rows[0][2], .0001);
  const byDisease = new Map();
  const byKey = new Map();
  rows.forEach((r, i) => {
    if (!byDisease.has(r[0])) byDisease.set(r[0], []);
    byDisease.get(r[0]).push(i);
    byKey.set(key(r), i);
  });
  const families = [...new Set(rows.map(r => diseases[r[0]][1]))].sort();
  families.forEach(group => byId('family').add(new Option(group, group)));
  function put(id, text) { byId(id).textContent = text; }
  function node(tag, text, cls) {
    const item = document.createElement(tag);
    if (text != null) item.textContent = text;
    if (cls) item.className = cls;
    return item;
  }
  function paperLink(pmid, label) {
    const a = node('a', label || 'PMID ' + pmid);
    a.href = 'https://pubmed.ncbi.nlm.nih.gov/' + encodeURIComponent(pmid) + '/';
    a.target = '_blank'; a.rel = 'noopener';
    return a;
  }
  function pubmedQuery(q) { return 'https://pubmed.ncbi.nlm.nih.gov/?term=' + encodeURIComponent(q); }
  function pathInfo(r) {
    return [[r[0], r[4]], [r[3], r[4]], [r[3], r[1]]].map(([di, mi]) => ({
      disease: diseases[di][0], marker: markers[mi], evidence: edges[[di, mi]]
    }));
  }
  function hashFor(r) { return '#d=' + r[0] + '&m=' + r[1]; }
  function hashRank() {
    const hash = new URLSearchParams(location.hash.slice(1));
    return byKey.get(hash.get('d') + ',' + hash.get('m'));
  }
  function filterRanks(align = true) {
    const query = byId('search').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const group = byId('family').value;
    const needPCR = byId('assay').value;
    const prior = byId('prior').value;
    const sort = byId('sort').value;
    state.selected = ranked.filter(i => {
      const r = rows[i], disease = diseases[r[0]], broader = screen[key(r)];
      if (group && group !== disease[1]) return false;
      if (needPCR && !pcr[r[1]][0]) return false;
      if (prior === 'zero' && broader?.n !== 0) return false;
      if (prior === 'known' && !(broader?.n > 0)) return false;
      if (prior === 'unchecked' && broader?.n >= 0) return false;
      const label = [disease[0], disease[1], markers[r[1]]].join(' ').toLowerCase();
      return query.every(word => label.includes(word));
    });
    if (sort === 'pcr') state.selected.sort((a, b) => pcr[rows[b][1]][0] - pcr[rows[a][1]][0] || a-b);
    if (sort === 'path') state.selected.sort((a, b) => rows[b][5]-rows[a][5] || a-b);
    state.page = 0;
    state.matching = new Set(state.selected);
    if (align && state.selected.length && !state.matching.has(state.rank)) {
      choose(state.selected[0],false);
    } else {
      drawList();
      if (align) drawGraph();
    }
  }
  function drawList() {
    const total = state.selected.length;
    const pages = Math.max(1, Math.ceil(total / size));
    state.page = Math.min(Math.max(0, state.page), pages-1);
    const start = state.page * size;
    const body = byId('rows');
    body.replaceChildren();
    for (const rank of state.selected.slice(start, start + size)) {
      const [di, mi, probability] = rows[rank], tr = node('tr');
      if (rank === state.rank) tr.className = 'active';
      const cell = node('td'), button = node('button');
      button.type = 'button'; button.append(diseases[di][0] + ' · ', node('span', markers[mi], 'pair-symbol'));
      button.setAttribute('aria-label', 'Inspect rank ' + (rank+1) + ', ' + diseases[di][0] + ' with ' + markers[mi]);
      button.onclick = () => choose(rank, true);
      cell.append(button, node('small', diseases[di][1]));
      const prob = node('td'), meter = node('div', null, 'meter'), strip = node('i'), fill = node('b');
      fill.style.width = Math.max(1, Math.min(100,100*probability/maxForecast))+'%';
      strip.setAttribute('aria-hidden','true'); strip.append(fill);
      meter.append(strip, node('em', percent(probability))); prob.append(meter);
      tr.append(node('td', num(rank+1)), cell, prob, node('td', num(pcr[mi][0])));
      body.append(tr);
    }
    put('result-count', total ? 'Showing ' + num(start+1) + '–' + num(Math.min(start+size,total)) + ' of ' + num(total) + ' matching hypotheses' : '0 matching hypotheses');
    byId('empty').hidden = !!total;
    put('page', total ? 'Page ' + num(state.page+1) + ' of ' + num(pages) : '0 pages');
    byId('jump').max = pages; byId('jump').value = state.page+1;
    byId('prev').disabled = state.page === 0;
    byId('next').disabled = state.page >= pages-1;
  }
  function detail() {
    const r = rows[state.rank], [di,mi,probability] = r;
    const disease = diseases[di][0], marker = markers[mi];
    put('focus-disease', disease); put('selected-rank', '#' + num(state.rank+1));
    put('candidate-title', marker + ' in ' + disease);
    put('selected-family', diseases[di][1]); put('selected-prob', percent(probability));
    const p = byId('pcr-detail'), [count, pmid] = pcr[mi];
    p.replaceChildren(node('strong', 'PCR evidence. '), document.createTextNode(count ? num(count) + ' sample paper' + (count===1?'':'s') + ' mention' + (count===1?'s':'') + ' ' + marker + ' and quantitative or digital PCR. ' : 'No quantitative or digital PCR co-mentions for this marker in the sample.'));
    if (count && pmid) p.append(paperLink(pmid,'Read an example'));
    const wider = byId('wider'), status = screen[key(r)];
    wider.replaceChildren();
    if (status?.n >= 0) {
      wider.append(node('strong','Wider PubMed screen. '), document.createTextNode(status.n ? num(status.n) + ' search hit' + (status.n===1?'':'s') + '. ' : 'Zero hits with the recorded search. Synonyms and unindexed work may still contain this pair.'));
      if (status.pmid) wider.append(paperLink(status.pmid,'Read the prior hit'));
    } else wider.textContent = 'Wider PubMed screening is pending for this pair.';
    const q = status?.q || ('"' + disease + '" AND "' + marker + '"');
    byId('feasibility').href = 'opportunities/feasibility.html' + hashFor(r);
    byId('pubmed-search').href = pubmedQuery(q); byId('permalink').href = hashFor(r);
    const path = byId('paper-path'); path.replaceChildren();
    pathInfo(r).forEach(({disease,marker,evidence}, i) => {
      const card = node('article',null,'paper-step');
      card.append(node('span',['Target and shared marker','Related disease and shared marker','Related disease and candidate'][i],'meta'),node('h4',disease + ' · ' + marker),node('p',num(evidence[0])+' co-mention papers'));
      for (const pmid of evidence.slice(1).filter(Boolean)) card.append(paperLink(pmid));
      path.append(card);
    });
    drawGraph();
  }
  function choose(rank, move, save = true) {
    state.rank = rank;
    if (dpos?.has(rows[rank][0])) { hovered=rank; drawMatrix(); matrixStatus(); }
    state.yaw = 0; state.pitch = 0;
    if (save && location.hash !== hashFor(rows[rank])) history.replaceState(null,'',hashFor(rows[rank]));
    detail(); drawList();
    if (move) {
      const el = byId('explore-title');
      el.tabIndex = -1;
      el.focus({preventScroll:true});
      byId('explore').scrollIntoView({behavior:'instant',block:'start'});
    }
  }
  const svgNS = 'http://www.w3.org/2000/svg';
  function svgItem(tag, attributes, text) {
    const el = document.createElementNS(svgNS, tag);
    Object.entries(attributes).forEach(([k,v]) => el.setAttribute(k,v));
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function splitLabel(label, maxChars) {
    const words = label.split(/\s+/), lines = [];
    let line = '';
    for (const word of words) {
      if (line && (line.length+word.length+1)>maxChars) {lines.push(line); line=word;}
      else line = line ? line + ' ' + word : word;
    }
    if (line) lines.push(line);
    return lines;
  }
  const svg = byId('graph'), sky = byId('sky');
  function drawGraph() {
    const r = rows[state.rank], [di,mi,,bd,bm] = r;
    const siblings = byDisease.get(di).filter(index => index!==state.rank && state.matching?.has(index)).slice(0,2);
    const width = Math.max(220,sky.clientWidth), height = Math.max(240,sky.clientHeight);
    svg.setAttribute('viewBox','0 0 ' + width + ' ' + height);
    const group = svgItem('g',{'data-layer':'scene'});
    svg.querySelector('[data-layer]')?.remove(); svg.append(group);
    const vertices = [
      {id:'d',label:diseases[di][0],pos:[-.59,-.05,-.2],kind:'disease'},
      {id:'m',label:markers[mi],pos:[.6,-.05,.32],kind:'candidate',r:state.rank},
      {id:'x',label:markers[bm],pos:[-.59,.67,.02],kind:'marker'},
      {id:'b',label:diseases[bd][0],pos:[.55,.67,-.12],kind:'disease'}
    ];
    siblings.forEach((idx, i) => vertices.push({id:'s'+i,label:markers[rows[idx][1]],pos:[i===0?-.34:.4,-.73,i===0?.16:-.26],kind:'other',r:idx}));
    const get = Object.fromEntries(vertices.map(v=>[v.id,v]));
    const colors = {disease:'#79bfef',candidate:'#fbd799',marker:'#caa8fd',other:'#caa8fd'};
    const font = width < 450 ? 12 : 14;
    const maxLabel = width < 450 ? 17 : 23;
    for (const v of vertices) {
      const [x,y,z]=v.pos, cy=Math.cos(state.yaw),sy=Math.sin(state.yaw),cp=Math.cos(state.pitch),sp=Math.sin(state.pitch);
      const xx=x*cy+z*sy,zz=z*cy-x*sy,yy=y*cp-zz*sp;
      const depth=zz*cp+y*sp, perspective=2.8/(2.8-depth*.45);
      v.x=width*(.5+xx*.43*perspective);v.y=height*(.44+yy*.47*perspective);
      v.radius=(v.kind==='candidate'?9:v.id==='d'?7.5:6)*(1+depth*.13);
    }
    function line(a,b,candidate,active) {
      const start=get[a],end=get[b],stroke=candidate?(active?'#fbd799':'#9a8b76'):'#8daabf';
      const props={x1:start.x,y1:start.y,x2:end.x,y2:end.y,stroke,'stroke-width':candidate?(active?2.6:1.45):1.8,'stroke-linecap':'round'};
      if (candidate) props['stroke-dasharray']=active?'7 6':'3 6';
      const mark=svgItem('line',props);
      mark.append(svgItem('title',{},candidate?'Five-year co-mention forecast '+percent(rows[end.r][2]):'Observed co-mention'));
      group.append(mark);
      if (candidate) {
        const t=active?.52:.57;
        const x=start.x+(end.x-start.x)*t,y=start.y+(end.y-start.y)*t;
        const text=percent(rows[end.r][2]), w=text.length*(font*.55)+10;
        group.append(svgItem('rect',{x:x-w/2,y:y-10,width:w,height:19,rx:4,fill:'#101b27',stroke:active?'#6f6351':'#344151'}));
        group.append(svgItem('text',{x,y:y+4,'text-anchor':'middle',fill:active?'#ffe0a8':'#d0c3b3','font-family':'system-ui,sans-serif','font-size':font-1},text));
      }
    }
    line('d','x'); line('x','b'); line('b','m');
    siblings.forEach((_,i)=>line('d','s'+i,true,false));line('d','m',true,true);
    vertices.sort((a,b)=>a.radius-b.radius).forEach(v=>{
      const c=colors[v.kind], g=svgItem('g',{class:'graph-node'});
      if (v.r!==undefined && v.r!==state.rank) {
        g.setAttribute('data-pick',v.r); g.setAttribute('role','button');g.setAttribute('tabindex','0');
        g.setAttribute('aria-label','Inspect '+v.label+' in '+diseases[di][0]);
        g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(v.r,false);}});
      }
      g.append(svgItem('title',{},v.label + (v.r===undefined?'':' · '+percent(rows[v.r][2]))));
      g.append(svgItem('circle',{cx:v.x,cy:v.y,r:Math.max(18,v.radius+6),fill:'transparent'}));
      if (v.kind==='candidate' || v.id==='d') g.append(svgItem('circle',{cx:v.x,cy:v.y,r:v.radius+6,stroke:c,'stroke-opacity':'.48',fill:c,'fill-opacity':'.07'}));
      g.append(svgItem(v.kind==='disease'?'rect':'circle',v.kind==='disease'?{x:v.x-v.radius,y:v.y-v.radius,width:v.radius*2,height:v.radius*2,rx:2.4,fill:c,stroke:'#cfe9ff','stroke-width':1,class:'node-outer'}:{cx:v.x,cy:v.y,r:v.radius,fill:c,stroke:'#e1d8d3','stroke-width':.85,class:'node-outer'}));
      const lines=splitLabel(v.label,maxLabel);const lineH=font+1;
      const endY=v.y < height*.58 ? v.y+v.radius+lineH+4 : Math.min(v.y+v.radius+lineH+4,height-4-(lines.length-1)*lineH);
      lines.forEach((line,i)=>{
        const half=Math.min(width*.45,line.length*font*.31+5),x=Math.min(width-half,Math.max(half,v.x));
        g.append(svgItem('text',{x,y:endY+i*lineH,'text-anchor':'middle',fill:v.kind==='candidate'?'#ffe0a8':'#e4edf5','font-weight':v.kind==='candidate'?700:550,'font-family':'system-ui,sans-serif','font-size':font,class:'graph-text'},line));
      });
      group.append(g);
    });
  }
  let drag;
  svg.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={x:e.clientX,y:e.clientY,yaw:state.yaw,pitch:state.pitch,pick:e.target.closest('[data-pick]')?.getAttribute('data-pick'),moved:false}; svg.setPointerCapture(e.pointerId);});
  svg.addEventListener('pointermove',e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved && Math.hypot(dx,dy)<4)return;
    drag.moved=true;state.yaw=drag.yaw+dx*.009;state.pitch=Math.max(-.68,Math.min(.68,drag.pitch+dy*.006));drawGraph();
  });
  svg.addEventListener('pointerup',()=>{const d=drag;drag=null;if(d && !d.moved && d.pick!==undefined)choose(+d.pick,false);});
  svg.addEventListener('pointercancel',()=>{drag=null;});
  byId('rotate-left').onclick=()=>{state.yaw-=.24;drawGraph();};byId('rotate-right').onclick=()=>{state.yaw+=.24;drawGraph();};
  byId('graph-reset').onclick=()=>{state.yaw=0;state.pitch=0;drawGraph();};
  if (window.ResizeObserver) new ResizeObserver(drawGraph).observe(sky);
  else window.addEventListener('resize',drawGraph);
  byId('search').addEventListener('input',filterRanks);
  for(const id of ['family','assay','prior','sort']) byId(id).onchange=filterRanks;
  byId('clear').onclick=()=>{for(const id of ['family','assay','prior','search']) byId(id).value='';byId('sort').value='rank';filterRanks();};
  function jumpPage() {const n=Number(byId('jump').value); if (Number.isInteger(n) && n>0) { state.page=n-1; drawList(); }}
  byId('go').onclick=jumpPage; byId('jump').onkeydown=e=>{if(e.key==='Enter')jumpPage();};
  byId('prev').onclick=()=>{state.page--;drawList();};byId('next').onclick=()=>{state.page++;drawList();};
  window.addEventListener('hashchange',()=>{const rank=hashRank();if(rank!==undefined)choose(rank,true,false);});
  put('stat-ranks',num(rows.length));put('stat-diseases',num(new Set(rows.map(r=>r[0])).size));
  put('stat-markers',num(new Set(rows.map(r=>r[1])).size));put('stat-papers',num(stats.records));
  put('held-summary','Of '+num(stats.heldN)+' eligible disease–marker pairs at the end of 2020, '+num(stats.heldHits)+' ('+percent(stats.heldHits/stats.heldN)+') first appeared together during 2021–2025. The table compares the group forecasts with what followed.');
  put('model-score','Held-out AUROC was '+stats.auc.toFixed(3)+' (0.5 represents random ordering). The Brier score was '+stats.brier.toFixed(4)+' against '+stats.baselineBrier.toFixed(4)+' for the constant forecast learned from the 2016–2020 event rate. Lower Brier scores indicate smaller probability errors.');
  put('pop-score','A simpler model using disease and marker frequencies scored '+stats.popularityAuc.toFixed(3)+' AUROC and '+stats.popularityBrier.toFixed(4)+' Brier. Among the network model’s 100 highest-ranked held-out pairs, '+num(stats.heldTop100Hits)+' subsequently appeared together.');
  put('sample-info','The December 2, 2026 snapshot includes '+num(stats.records)+' eligible unique PubMed articles from a multi-journal pathology panel and a targeted tumor PCR search. '+num(stats.abstractMissing)+' lack an abstract. Counts of PCR papers describe marker-level co-mentions across diseases.');
  stats.bins.filter(bin=>bin[0]>0).forEach(([n,p,o])=>{const tr=node('tr');tr.append(node('td',num(n)),node('td',percent(p)),node('td',percent(o)));byId('bins').append(tr);});
  const chart = byId('matrix');
  const chartBox = byId('matrix-frame');
  const paint = chart.getContext('2d');
  let matrixRows=[], matrixCols=[], dpos, mpos, hovered, chartArea;
  const palette = [[42,72,104],[67,141,160],[143,197,160],[249,213,134]];
  const sortedProbs = rows.map(r=>r[2]).sort((a,b)=>a-b);
  const breaks = [0,.5,.9,1].map(f=>sortedProbs[Math.floor(f*(sortedProbs.length-1))]);
  const colors = new Map();
  function cellColor(p) {
    if(colors.has(p)) return colors.get(p);
    let band=p<breaks[1]?0:p<breaks[2]?1:2;
    const f=Math.max(0,Math.min(1,(p-breaks[band])/(breaks[band+1]-breaks[band]||1)));
    const rgb=palette[band].map((v,k)=>Math.round(v*(1-f)+palette[band+1][k]*f));
    const c='rgb('+rgb.join(',')+')'; colors.set(p,c);return c;
  }
  function prepareMatrix() {
    const family=byId('matrix-family').value;
    matrixRows=[...byDisease.keys()].filter(d=>!family||diseases[d][1]===family).sort((a,b)=>diseases[a][1].localeCompare(diseases[b][1]) || diseases[a][0].localeCompare(diseases[b][0]));
    matrixCols=[...new Set(rows.map(r=>r[1]))].sort((a,b)=>markers[a].localeCompare(markers[b]));
    dpos = new Map(matrixRows.map((v,i)=>[v,i]));mpos=new Map(matrixCols.map((v,i)=>[v,i]));
    hovered=dpos.has(rows[state.rank][0])?state.rank:byDisease.get(matrixRows[0])[0];
    chart.setAttribute('aria-label',matrixRows.length+' disease rows by '+matrixCols.length+' marker columns. Use arrow keys to select a pair and Enter to inspect.');
    drawMatrix(); matrixStatus();
  }
  function matrixStatus() {
    const r=rows[hovered];
    put('matrix-status','Rank '+num(hovered+1)+' · '+diseases[r[0]][0]+' × '+markers[r[1]]+' · '+percent(r[2]));
  }
  function drawMatrix() {
    if(!dpos || !paint) return;
    const width=chartBox.clientWidth,height=chartBox.clientHeight,dpr=Math.min(window.devicePixelRatio||1,3);
    chart.width=Math.round(width*dpr); chart.height=Math.round(height*dpr);
    paint.setTransform(dpr,0,0,dpr,0,0);
    const x0=width<540?27:40,y0=20,w=width-x0-16,h=height-y0-47;
    const dx=w/matrixCols.length,dy=h/matrixRows.length;
    chartArea={x0,y0,dx,dy,w,h};
    paint.fillStyle='#18222e';paint.fillRect(x0,y0,w,h);
    for(const r of rows) {
      if(!dpos.has(r[0]))continue;
      paint.fillStyle=cellColor(r[2]);
      paint.fillRect(x0+mpos.get(r[1])*dx,y0+dpos.get(r[0])*dy,dx+.14,dy+.12);
    }
    for(let i=1;i<matrixRows.length;i++)if(diseases[matrixRows[i]][1]!==diseases[matrixRows[i-1]][1]){
      paint.fillStyle='#0d1722';paint.fillRect(x0,y0+i*dy-.4,w,.8);
    }
    paint.font='12px system-ui,sans-serif';paint.fillStyle='#b4c5d4';paint.textBaseline='middle';
    paint.save();paint.translate(x0*.5,y0+h*.5);paint.rotate(-Math.PI/2);paint.textAlign='center';paint.fillText(matrixRows.length+' diseases',0,0);paint.restore();
    const ticks=width<500?3:5;
    for(let i=0;i<ticks;i++){const idx=Math.round(i*(matrixCols.length-1)/(ticks-1));paint.textAlign=i===0?'left':i===ticks-1?'right':'center';paint.fillText(markers[matrixCols[idx]],x0+(idx+.5)*dx,y0+h+10);}
    paint.textAlign='center';paint.fillText(matrixCols.length+' markers, alphabetical',x0+w*.5,height-12);
    const r=rows[hovered];
    if(!r||!dpos.has(r[0]))return;
    const x=x0+(mpos.get(r[1])+.5)*dx,y=y0+(dpos.get(r[0])+.5)*dy;
    paint.beginPath();paint.strokeStyle='#f7fbff';paint.lineWidth=1.2;paint.arc(x,y,Math.max(5,Math.min(12,dy*.52)),0,2*Math.PI);paint.stroke();
  }
  function locateCell(e) {
    if(!chartArea)return;
    const rect=chart.getBoundingClientRect(),a=chartArea;
    const col=Math.floor((e.clientX-rect.left-a.x0)/a.dx),row=Math.floor((e.clientY-rect.top-a.y0)/a.dy);
    if(col<0||row<0||col>=matrixCols.length||row>=matrixRows.length)return;
    return byKey.get(matrixRows[row]+','+matrixCols[col]);
  }
  function hoverCell(i) { if(i===undefined || i===hovered)return;hovered=i;matrixStatus();drawMatrix(); }
  let pendingHover;
  chart.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;cancelAnimationFrame(pendingHover);const i=locateCell(e);pendingHover=requestAnimationFrame(()=>hoverCell(i));});
  chart.addEventListener('click',e=>{const rank=locateCell(e);if(rank!==undefined){hoverCell(rank);choose(rank,true);}});
  chart.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();choose(hovered,true);return;}
    const move={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];
    if(!move)return;e.preventDefault();const r=rows[hovered];let i=dpos.get(r[0]),j=mpos.get(r[1]);
    for(let k=0;k<Math.max(matrixRows.length,matrixCols.length);k++){i=(i+move[0]+matrixRows.length)%matrixRows.length;j=(j+move[1]+matrixCols.length)%matrixCols.length;const rank=byKey.get(matrixRows[i]+','+matrixCols[j]);if(rank!==undefined){hoverCell(rank);break;}}
  });
  byId('matrix-open').onclick=()=>choose(hovered,true);
  families.forEach(group=>byId('matrix-family').add(new Option(group,group)));
  byId('matrix-family').onchange=prepareMatrix;
  const keyLabel=byId('matrix-scale');
  keyLabel.append('Forecast ',node('span',percent(breaks[0])),node('i'),node('span',percent(breaks[3])),' · Empty cell = no ranked pair');
  if(window.ResizeObserver)new ResizeObserver(drawMatrix).observe(chartBox);

  const initial = hashRank() ?? 0;
  filterRanks(false);choose(initial,false,false);prepareMatrix();
})();
