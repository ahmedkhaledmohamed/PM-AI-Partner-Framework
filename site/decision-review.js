"use strict";

const byId = id => document.getElementById(id);
const make = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const MAX_BYTES = 1024 * 1024;
const labels = {
  unknown: "Unknown", present_in_scope: "Present in inspected scope", not_found_in_scope: "Not found in inspected scope",
  enabled_in_scope: "Enabled in scope", disabled_in_scope: "Disabled in scope",
  coverage_incomplete: "Coverage incomplete", observed_in_scope: "Observed in scope",
  not_selected: "Not selected", discovery_accepted: "Discovery accepted (recorded)", build_accepted: "Build accepted (recorded)",
  open: "Open", resolved_for_scope: "Resolved for scope"
};
const facets = ["behavior", "rollout", "measurement", "decision"];
const titles = {behavior:"Implementation", rollout:"Rollout", measurement:"Measurement", decision:"Decision"};
let current = null, selected = 0, all = false, generation = 0;
const offline = location.protocol === "file:";

function statePill(value) {
  const style = value === "unknown" ? " unknown" :
    ["not_found_in_scope","coverage_incomplete","open","disabled_in_scope"].includes(value) ? " caution" : "";
  return make("span", labels[value] || value, "pill" + style);
}
function refLinks(ids) {
  const refs = make("div", undefined, "refs");
  if (!ids.length) refs.append(make("span", "No source linked", "empty"));
  for (const id of ids) {
    const a = make("a", id, "ref");
    // IDs have passed the structural validator. Use generated numeric anchors, not arbitrary locators.
    const index = current.sources.findIndex(s => s.id === id);
    a.href = "#source-" + index;
    a.addEventListener("click", e => {
      e.preventDefault();
      if (!byId("source-" + index)) { all = true; renderSources(); }
      const target = byId("source-" + index);
      if (target) { target.open = true; target.scrollIntoView({block:"center"}); target.querySelector("summary").focus({preventScroll:true}); }
    });
    refs.append(a);
  }
  return refs;
}
function relation(title, ids) {
  const box = make("div");
  box.append(make("p", title, "label"), refLinks(ids));
  return box;
}
function stat(label, value, note) {
  const el = make("div", undefined, "stat");
  el.append(make("span", label), make("b", String(value)), make("small",note));
  return el;
}
function renderRecord(record, sample) {
  current = record; selected = 0; all = false;
  byId("question").textContent = record.question;
  byId("mode").textContent = sample ? "Fictional worked example" : "Local record · private";
  byId("error").hidden = true; byId("review").hidden = false;
  byId("stats").replaceChildren(
    stat("Outcomes",record.outcomes.length,"distinct product outcomes"),
    stat("Sources",record.sources.length,"recorded evidence"),
    stat("Unknown facets",record.outcomes.reduce((sum,o)=>sum+facets.filter(key=>o[key].state==="unknown").length,0),"across all outcomes"),
    stat("Open conflicts",record.conflicts.filter(c=>c.state==="open").length,"recorded; not inferred")
  );
  const meta = byId("meta");
  meta.replaceChildren();
  for (const [label,value] of [["Record",record.id],["As of",record.asOf],["Task locator",record.task]]) {
    meta.append(make("dt",label),make("dd",value));
  }
  byId("status").textContent = sample ? "Fictional example loaded. No customer or product proof." : "Local record passed structural checks. No evidence or approval independently verified.";
  renderOutcome();
  renderConflicts();
}
function renderOutcome() {
  if (!current) return;
  const list = byId("outcomes"); list.replaceChildren();
  current.outcomes.forEach((o,i) => {
    const b = make("button",undefined,"outcome"); b.type="button";
    b.setAttribute("aria-pressed",String(i===selected));
    b.append(make("span",o.label,"outcome-title"),make("small",facets.filter(k=>o[k].state==="unknown").length+" of 4 facets unknown"));
    b.addEventListener("click",()=>{selected=i;all=false;renderOutcome();byId("outcomes").children[i].focus();});
    list.append(b);
  });
  const o = current.outcomes[selected], detail = byId("detail");
  const head = make("div",undefined,"panel-head"), heading = make("div");
  const title = make("h2",o.label); title.id="outcome-title";
  heading.append(title,make("p","Outcome: "+o.id,"sub"));head.append(heading);
  const context = make("div",undefined,"context");
  context.append(relation("Origin",o.originRefs),relation("Constraints",o.constraintRefs));
  const grid = make("div",undefined,"grid");
  for (const key of facets) {
    const f = o[key], card = make("section",undefined,"facet"), h=make("div",undefined,"facet-head");
    h.append(make("h3",titles[key]),statePill(f.state));
    card.append(h,make("p",f.note),refLinks(f.refs));
    if (key === "decision" && ["discovery_accepted","build_accepted"].includes(f.state)) {
      const ap = make("div",undefined,"approval");
      ap.append(make("strong","Recorded approval claim"),make("p",f.approval.approver),make("p",f.approval.statement),refLinks([f.approval.sourceRef]));
      card.append(ap);
    }
    grid.append(card);
  }
  const next = make("div",undefined,"next");
  next.append(make("h3","Proposed next action"),make("p",o.next),make("small","Review and authorize separately before acting."));
  detail.replaceChildren(head,context,grid,next);
  renderSources();
}
function renderSources() {
  const o=current.outcomes[selected], ids=new Set([...o.originRefs,...o.constraintRefs,...facets.flatMap(k=>o[k].refs)]);
  const list=byId("sources"); list.replaceChildren();
  byId("evidence-title").textContent=all?"All recorded sources":"Evidence for this outcome";
  byId("all-sources").textContent=all?"Show linked sources":"Show all sources";
  byId("all-sources").setAttribute("aria-pressed",String(all));
  current.sources.forEach((s,i)=>{
    if(!all&&!ids.has(s.id))return;
    const d=make("details",undefined,"source");d.id="source-"+i;
    const sum=make("summary",s.id);sum.append(make("span",s.role,"role"));
    const body=make("div",undefined,"body");body.append(make("p",s.statement));
    const dl=make("dl");
    for(const [name,value] of [["Recorded scope",s.scope],["Observed on",s.observedOn],["Revision",s.revision??"Unknown"],["Locator (not opened)",s.locator]]) dl.append(make("dt",name),make("dd",value));
    body.append(dl);d.append(sum,body);list.append(d);
  });
  if(!list.childElementCount)list.append(make("p","No recorded sources in this view.","empty"));
}
function renderConflicts() {
  const box=byId("conflicts"), h=make("h2","Record-wide conflicts");h.id="conflict-title";
  box.replaceChildren(h,make("p","These apply to the whole record, not just the selected outcome.","sub"));
  if (!current.conflicts.length) box.append(make("p","No conflicts recorded; this does not establish agreement.","sub"));
  for(const c of current.conflicts){
    const el=make("div",undefined,"conflict");
    el.append(statePill(c.state),make("p",c.note),make("p","Remaining: "+c.remaining),refLinks(c.refs));box.append(el);
  }
}
function showError(message, errors=[]) {
  current=null;byId("review").hidden=true;byId("question").textContent="Record could not be reviewed";
  byId("mode").textContent="Local record · invalid";
  const box=byId("error");box.hidden=false;box.replaceChildren(make("strong",message));
  if(errors.length){const ul=make("ul");errors.slice(0,8).forEach(e=>ul.append(make("li",e)));box.append(ul);}
  byId("status").textContent="No record displayed. Select another file or load the example.";
}
byId("all-sources").addEventListener("click",()=>{if(current){all=!all;renderSources();}});
byId("reset").addEventListener("click",()=>{generation++;if(byId("file"))byId("file").value="";renderRecord(EXAMPLE,true);});
if(offline){
  byId("home").hidden=true;byId("download").hidden=true;
  byId("privacy-title").textContent="Offline review";
  byId("privacy-note").textContent="Read one decision-record JSON file locally (up to 1 MiB). Nothing is uploaded or stored by this page. Reload to clear your record.";
  byId("import-label").hidden=false;
  byId("file").addEventListener("change",async()=>{
    const file=byId("file").files[0];
    if(!file)return;
    const seq=++generation;
    if(file.size>MAX_BYTES){showError("File exceeds the 1 MiB reviewer limit.");return;}
    current=null;byId("review").hidden=true;byId("error").hidden=true;byId("status").textContent="Checking local record…";
    try{
      const bytes=await file.arrayBuffer();if(seq!==generation)return;
      if(bytes.byteLength>MAX_BYTES){showError("File exceeds the 1 MiB reviewer limit.");return;}
      const raw=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
      const record=JSON.parse(raw);
      if([record?.sources,record?.outcomes,record?.conflicts].some(x=>Array.isArray(x)&&x.length>500)){
        showError("Reviewer limit: 500 items per source, outcome or conflict list.");return;
      }
      const errors=validate(record);
      if(errors.length){showError("Decision record failed structural checks.",errors);return;}
      renderRecord(record,false);
    }catch{if(seq===generation)showError("Cannot parse a UTF-8 JSON decision record.");}
  });
}else{
  // Hosted page has no private-file input or network calls.
  byId("import-label").remove();
}
renderRecord(EXAMPLE,true);
