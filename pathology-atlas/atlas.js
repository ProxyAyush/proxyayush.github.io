"use strict";

const atlas = window.ATLAS_DATA;
const leads = window.THESIS_LEADS;
const byId = (id) => document.getElementById(id);
const fmt = new Intl.NumberFormat("en");
const pct = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 });
const topics = new Map(atlas.topics.map((topic, order) => [topic.id, { ...topic, order }]));
const colors = { Disease: "#66b5ff", Method: "#75ead1", Workflow: "#ffbb7a", Marker: "#c7a6ff" };
const stage = byId("graph");
const ctx = stage.getContext("2d");
const era = byId("era");
const threshold = byId("threshold");
const first = byId("topic-a");
const second = byId("topic-b");
const timelineTopic = byId("timeline-topic");
const state = { yaw: -0.16, pitch: -0.09, zoom: 1, pointer: null, hover: null, drawn: [], lines: [] };
const defaultTopic = "cytology";
const defaultPair = "egfr";
const urlFor = (id) => /^\d+$/.test(id) ? "https://pubmed.ncbi.nlm.nih.gov/" + id + "/" : id;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function link(id, label) {
  const a = element("a", label);
  a.href = urlFor(id);
  a.target = "_blank";
  a.rel = "noopener";
  return a;
}

function option(select, value, label) {
  const item = element("option", label);
  item.value = value;
  select.append(item);
}

function keyFor(a, b) {
  return topics.get(a).order < topics.get(b).order ? a + "|" + b : b + "|" + a;
}

function pairEntries(group) {
  return Object.entries(group.edges).map(([key, data]) => {
    const [a, b] = key.split("|");
    return { key, a, b, ...data };
  });
}

function countText(n) {
  return fmt.format(n);
}

const [firstYear, lastYear] = [atlas.meta.eras[0][0], atlas.meta.eras.at(-1)[1]];
const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);
const date = new Date(atlas.meta.asOf + "T00:00:00Z");
byId("snapshot").textContent = "Snapshot as of " + new Intl.DateTimeFormat("en", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date);
byId("record-count").textContent = countText(atlas.meta.unique);
byId("date-range").textContent = firstYear + "–" + lastYear;
byId("topic-count").textContent = countText(topics.size);
byId("india-count").textContent = countText(atlas.meta.india);
byId("coverage").textContent = "This targeted PubMed title, abstract and MeSH search covers PCR-related tumor pathology. NIH returned " + countText(atlas.meta.unique) + " unique records, including " + countText(atlas.meta.articles) + " articles with a PubMed citation and " + countText(atlas.meta.abstracts) + " article abstracts. The graph and timeline omit " + countText(atlas.meta.retracted) + " articles marked retracted. " + countText(atlas.meta.tagged) + " of the " + countText(atlas.meta.analyzed) + " analyzed articles matched a map topic. " + countText(atlas.meta.undated) + " articles had no usable year and appear only in the all-years view. The query can include preclinical studies. India and RMLIMS counts are affiliation text matches, with incomplete historical coverage.";
byId("query").textContent = atlas.meta.query;
for (const w of atlas.meta.windows) {
  byId("windows").append(element("li", w.from + " through " + w.to + " · " + countText(w.hits) + " hits"));
}
for (const [start, end] of atlas.meta.eras) option(era, start, start + "–" + end);
for (const topic of topics.values()) {
  option(first, topic.id, topic.label);
  option(timelineTopic, topic.id, topic.label);
  byId("definitions").append(element("dt", topic.label), element("dd", topic.pattern));
}

function fillCompare() {
  const previous = second.value;
  second.replaceChildren();
  option(second, "", "All related topics");
  for (const topic of topics.values()) {
    if (topic.id !== first.value) option(second, topic.id, topic.label);
  }
  second.value = topics.has(previous) && previous !== first.value ? previous : "";
}

function selectTopics(a, b = "") {
  first.value = a;
  fillCompare();
  second.value = b;
  render();
}

function localBadge(row) {
  if (row.rml) return " · RMLIMS Lucknow affiliation";
  return row.india ? " · India affiliation" : "";
}

function renderEvidence() {
  const group = atlas.groups[era.value];
  const a = first.value;
  const b = second.value;
  const info = b ? group.edges[keyFor(a, b)] : group.nodes[a];
  const panel = byId("evidence");
  const title = b ? topics.get(a).label + " × " + topics.get(b).label : topics.get(a).label;
  panel.replaceChildren(element("h3", title));
  const metric = element("div", undefined, "evidence-metric");
  metric.append(element("b", countText(info?.n || 0)), element("span", b ? "shared papers" : "matching papers"));
  panel.append(metric);
  if (info) {
    const stats = b ? "Jaccard " + pct.format(info.j) + " · Lift " + info.lift.toFixed(1) + "× · " : "";
    panel.append(element("p", stats + countText(info.india) + " with an India affiliation mention", "evidence-info"));
  } else {
    panel.append(element("p", "No search records matched this selection in this era.", "evidence-info"));
  }
  if (!b) {
    const related = pairEntries(group).filter((p) => p.a === a || p.b === a).sort((l, r) => r.n - l.n).slice(0, 4);
    const buttons = element("div", undefined, "related");
    for (const pair of related) {
      const other = pair.a === a ? pair.b : pair.a;
      const button = element("button", topics.get(other).label);
      button.type = "button";
      button.addEventListener("click", () => selectTopics(a, other));
      buttons.append(button);
    }
    panel.append(buttons);
  }
  if (!info?.e.length) return;
  panel.append(element("p", "Selected early, recent and locally affiliated records", "evidence-info"));
  const list = element("ul", undefined, "paper-list");
  for (const id of info.e) {
    const row = atlas.papers[id];
    const item = element("li", undefined, "paper");
    item.append(link(id, row.title), element("small", [row.year, row.journal, "PMID " + id].filter(Boolean).join(" · ") + localBadge(row)));
    list.append(item);
  }
  panel.append(list);
}

function initialPositions() {
  const n = topics.size;
  const edges = atlas.groups.all.edges;
  const nodes = [...topics.values()].map((topic, i) => {
    const y = 1 - 2 * (i + .5) / n;
    const theta = i * Math.PI * (3 - Math.sqrt(5));
    return { ...topic, x: Math.sqrt(1 - y * y) * Math.cos(theta), y, z: Math.sqrt(1 - y * y) * Math.sin(theta) };
  });
  for (let iteration = 0; iteration < 240; iteration++) {
    const momentum = .018 * (1 - iteration / 245);
    const force = nodes.map((p) => [-.23 * p.x, -.23 * p.y, -.23 * p.z]);
    for (let i = 0; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const d = Math.max(.01, Math.hypot(dx, dy, dz));
        const edge = edges[keyFor(a.id, b.id)];
        const similarity = edge?.n >= 10 ? Math.sqrt(edge.j) * Math.log1p(Math.min(edge.lift, 15)) : 0;
        const magnitude = (similarity * 1.75 * (d - .22) - .043 / (d * d)) / d;
        for (const [k, delta] of [dx, dy, dz].entries()) {
          force[i][k] += magnitude * delta;
          force[j][k] -= magnitude * delta;
        }
      }
    }
    nodes.forEach((p, i) => {
      p.x += force[i][0] * momentum;
      p.y += force[i][1] * momentum;
      p.z += force[i][2] * momentum;
    });
  }
  return nodes;
}

const positions = initialPositions();

function draw() {
  if (!ctx) return;
  const { width, height } = stage.getBoundingClientRect();
  if (!width || !height) return;
  const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
  if (stage.width !== Math.round(width * pixelRatio) || stage.height !== Math.round(height * pixelRatio)) {
    stage.width = Math.round(width * pixelRatio);
    stage.height = Math.round(height * pixelRatio);
  }
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const group = atlas.groups[era.value];
  const floor = Number(threshold.value);
  const a = first.value;
  const b = second.value;
  const selectedKey = b ? keyFor(a, b) : "";
  const qualifying = pairEntries(group).filter((edge) => edge.n >= floor).sort((l, r) => r.j - l.j);
  const edges = qualifying.filter((edge, i) => i < 52 || edge.a === a || edge.b === a || edge.a === b || edge.b === b);
  const selected = group.edges[selectedKey];
  if (selected && !edges.some((edge) => edge.key === selectedKey)) {
    const [left, right] = selectedKey.split("|");
    edges.push({ key: selectedKey, a: left, b: right, ...selected });
  }
  const showing = new Set(edges.flatMap((edge) => [edge.a, edge.b]).concat(a, b));
  byId("graph-status").textContent = countText(qualifying.length) + " connections meet filter · " + countText(edges.length) + " drawn";
  const yawCos = Math.cos(state.yaw), yawSin = Math.sin(state.yaw);
  const pitchCos = Math.cos(state.pitch), pitchSin = Math.sin(state.pitch);
  const size = Math.min(width, height) * .47 * state.zoom;
  const projected = positions.filter((p) => showing.has(p.id)).map((node) => {
    const { x, y, z } = node;
    const ax = x * yawCos - z * yawSin;
    const az = x * yawSin + z * yawCos;
    const ay = y * pitchCos - az * pitchSin;
    const depth = y * pitchSin + az * pitchCos;
    const scale = 4 / (4 - depth);
    const count = group.nodes[node.id]?.n || 0;
    const r = (3.7 + Math.log10(count + 1) * 1.55) * scale;
    return { ...node, sx: width * .50 + ax * size * scale, sy: height * .49 + ay * size * scale, depth, r, count };
  }).sort((l, r) => l.depth - r.depth);
  state.drawn = projected;
  const points = new Map(projected.map((p) => [p.id, p]));
  state.lines = edges.map((edge) => ({ ...edge, left: points.get(edge.a), right: points.get(edge.b) })).filter((edge) => edge.left && edge.right);
  for (const edge of state.lines) {
    const active = edge.key === selectedKey || edge.key === state.hover?.key;
    const connected = edge.a === a || edge.b === a || edge.a === b || edge.b === b;
    ctx.beginPath();
    ctx.moveTo(edge.left.sx, edge.left.sy);
    ctx.lineTo(edge.right.sx, edge.right.sy);
    ctx.strokeStyle = active ? "#d8fff1" : connected ? "#75ead17b" : "#7893af43";
    ctx.lineWidth = active ? 2.8 : connected ? 1.25 : .6 + Math.sqrt(edge.j) * 1.15;
    ctx.setLineDash(edge.n < floor ? [5, 5] : []);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const p of projected) {
    const active = p.id === a || p.id === b || p.id === state.hover?.id;
    if (active) {
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, p.r + 5, 0, 2 * Math.PI);
      ctx.fillStyle = colors[p.group] + "48";
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, p.r, 0, 2 * Math.PI);
    ctx.fillStyle = colors[p.group];
    ctx.fill();
    ctx.strokeStyle = active ? "#f0fff9" : "#0b1721";
    ctx.lineWidth = active ? 1.8 : 1;
    ctx.stroke();
  }
  const labels = projected.slice().sort((l, r) => Number([a,b,state.hover?.id].includes(r.id)) - Number([a,b,state.hover?.id].includes(l.id)) || r.depth - l.depth);
  const labelAreas = [];
  for (const p of labels) {
    const active = p.id === a || p.id === b || p.id === state.hover?.id;
    ctx.font = (active ? "650 13px " : "500 11px ") + "system-ui, sans-serif";
    const label = p.label === "MMR & microsatellite instability" ? "MMR / MSI" : p.label;
    const labelWidth = ctx.measureText(label).width;
    const x = Math.max(5, Math.min(width - labelWidth - 5, p.sx + p.r + 5));
    const y = p.sy + 4;
    const intersects = labelAreas.some((r) => r.x < x + labelWidth + 4 && x < r.x + r.w + 4 && Math.abs(r.y - y) < 13);
    if (!active && (intersects || y < 18 || y > height - 24)) continue;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#0b131e";
    ctx.strokeText(label, x, y);
    ctx.fillStyle = active ? "#f4fffb" : "#cedbeb";
    ctx.fillText(label, x, y);
    labelAreas.push({ x, y, w: labelWidth });
  }
}

function findMark(event) {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const node = [...state.drawn].reverse().find((point) => Math.hypot(point.sx - x, point.sy - y) <= point.r + 4);
  if (node) return node;
  let nearest = null;
  let distance = 5;
  for (const edge of state.lines) {
    const dx = edge.right.sx - edge.left.sx, dy = edge.right.sy - edge.left.sy;
    const length = dx * dx + dy * dy;
    if (length === 0) continue;
    const ratio = Math.max(0, Math.min(1, ((x - edge.left.sx) * dx + (y - edge.left.sy) * dy) / length));
    const d = Math.hypot(x - edge.left.sx - ratio * dx, y - edge.left.sy - ratio * dy);
    if (d < distance) {
      distance = d;
      nearest = edge;
    }
  }
  return nearest;
}

function render() {
  state.hover = null;
  draw();
  renderEvidence();
}

stage.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  state.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false };
  stage.setPointerCapture(event.pointerId);
});
stage.addEventListener("pointermove", (event) => {
  const pointer = state.pointer;
  if (pointer?.id === event.pointerId) {
    if (pointer.moved || Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 3) {
      state.yaw += (event.clientX - pointer.x) * .012;
      state.pitch += (event.clientY - pointer.y) * .012;
      pointer.moved = true;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      state.hover = null;
      draw();
    }
    return;
  }
  const mark = findMark(event);
  if ((mark?.id || mark?.key) !== (state.hover?.id || state.hover?.key)) {
    state.hover = mark;
    stage.style.cursor = mark ? "pointer" : "";
    draw();
  }
});
stage.addEventListener("pointerup", (event) => {
  if (state.pointer?.id !== event.pointerId) return;
  if (!state.pointer.moved) {
    const mark = findMark(event);
    if (mark?.id) selectTopics(mark.id);
    if (mark?.key) selectTopics(mark.a, mark.b);
  }
  state.pointer = null;
});
stage.addEventListener("lostpointercapture", () => { state.pointer = null; });
stage.addEventListener("pointerleave", () => {
  state.hover = null;
  draw();
});
stage.addEventListener("wheel", (event) => {
  event.preventDefault();
  state.zoom = Math.min(2.7, Math.max(.57, state.zoom * Math.exp(-event.deltaY * .0012)));
  draw();
}, { passive: false });
new ResizeObserver(draw).observe(stage);
byId("reset").addEventListener("click", () => {
  Object.assign(state, { yaw: -.16, pitch: -.09, zoom: 1 });
  draw();
});
era.addEventListener("change", render);
threshold.addEventListener("change", draw);
first.addEventListener("change", () => {
  fillCompare();
  render();
});
second.addEventListener("change", render);

function renderTimeline() {
  const series = timelineTopic.value ? atlas.meta.topicYears[timelineTopic.value] : atlas.meta.yearCounts;
  const chart = byId("year-chart");
  const detail = byId("year-detail");
  const max = Math.max(1, ...Object.values(series));
  chart.replaceChildren();
  chart.style.setProperty("--years", years.length);
  chart.setAttribute("role", "group");
  chart.setAttribute("aria-label", "Annual publication counts for " + (topics.get(timelineTopic.value)?.label || "the article corpus"));
  for (const year of years) {
    const n = series[year] || 0;
    const label = year + " · " + countText(n) + (n === 1 ? " article" : " articles") + (year === lastYear ? " · partial year" : "");
    const bar = element("button", undefined, year === lastYear ? "bar partial" : "bar");
    bar.type = "button";
    bar.style.setProperty("--bar", (n / max) * 100 + "%");
    bar.setAttribute("aria-label", label);
    bar.title = label;
    for (const event of ["focus", "pointerenter", "click"]) {
      bar.addEventListener(event, () => { detail.textContent = label; });
    }
    chart.append(bar);
  }
  document.querySelector(".year-axis")?.remove();
  const axis = element("div", undefined, "year-axis");
  for (const y of [firstYear, 1990, 2000, 2010, 2020, lastYear].filter((year, i, all) => year >= firstYear && year <= lastYear && all.indexOf(year) === i)) {
    axis.append(element("span", y));
  }
  chart.after(axis);
  const complete = years.slice(0, -1);
  const maxYear = complete.reduce((a, b) => (series[b] || 0) > (series[a] || 0) ? b : a, firstYear);
  detail.textContent = max > 1 ? "Peak complete year · " + maxYear + " · " + countText(series[maxYear] || 0) + " articles" : "Select a year to inspect its article count.";
}
timelineTopic.addEventListener("change", renderTimeline);

function renderFindings() {
  const panels = byId("findings");
  const triples = atlas.meta.intersections;
  const items = [
    [countText(triples["lung|egfr|cytology"].count) + " → " + countText(triples["lung|egfr|cytology|quality"].count),
      "Lung cancer, EGFR and cytology co-mentions, narrowed to records also matching concordance or adequacy terms."],
    [countText(triples["endometrial|msi|msp"].count),
      "Records jointly mentioning endometrial cancer, MMR/MSI and methylation testing terms."],
    [countText(triples["liquid|dpcr"].count),
      "Liquid biopsy and digital PCR co-mentions. This is an exploratory connection across tumor types."]
  ];
  for (const [value, text] of items) {
    const item = element("article", undefined, "finding");
    item.append(element("b", value), element("p", text));
    panels.append(item);
  }
}

function renderLeads() {
  for (const lead of leads) {
    const card = element("article", undefined, "card");
    card.append(element("div", lead.rank, "kicker"), element("h3", lead.title), element("p", lead.question));
    const n = atlas.meta.intersections[lead.intersection];
    if (lead === leads[0]) {
      const auditLink = element("a", "Search the 1,174 EGFR citations");
      auditLink.href = "audit.html#papers";
      card.append(auditLink);
    } else {
      card.append(element("p", countText(n.count) + " matching co-mentions in the atlas · " + countText(n.india) + " with India affiliation text"));
    }
    for (const [label, text] of [["Measure", lead.endpoint], ["Feasibility", lead.feasibility], ["Prior evidence", lead.evidence]]) {
      const p = element("p");
      p.append(element("strong", label + ". "), document.createTextNode(text));
      card.append(p);
    }
    const actions = element("div", undefined, "thesis-actions");
    for (const [id, label] of lead.sources) actions.append(link(id, label));
    const jump = element("button", "Inspect in map");
    jump.type = "button";
    jump.addEventListener("click", () => {
      era.value = "all";
      selectTopics(...lead.topics);
      byId("map").scrollIntoView();
    });
    actions.append(jump);
    card.append(actions);
    byId("thesis-list").append(card);
  }
}

selectTopics(defaultTopic, defaultPair);
renderTimeline();
renderFindings();
renderLeads();
