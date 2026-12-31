"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { renderReview } = require("../bin/build-site.js");
const { validate } = require("../bin/decision-record.js");
const root = path.resolve(__dirname,"../..");
const example = JSON.parse(fs.readFileSync(path.join(root,"framework/examples/saved-search-decision-record.json"),"utf8"));

test("published reviewer is generated from maintained sources and a valid fictional record", () => {
  const html = renderReview();
  assert.equal(fs.readFileSync(path.join(root,"docs/decision-review.html"),"utf8"),html);
  assert.deepEqual(validate(example),[]);
  assert.equal((html.match(/<script>/g)||[]).length,1);
  assert.equal((html.match(/<\/script>/g)||[]).length,1);
  assert.ok(!html.includes("/*__VALIDATOR__*/"));
  assert.ok(!html.includes("/*__EXAMPLE__*/"));
  assert.ok(!html.includes("/*__CONTROLLER__*/"));
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/<script\s+src=|<link\s+[^>]*rel=["']stylesheet/i);
});

test("browser and CLI execute the same validator over the same inputs", () => {
  const html = renderReview();
  const script = html.split("<script>")[1].split("const byId =")[0];
  const browser = vm.runInNewContext(script+"\n({validate,example: EXAMPLE})");
  assert.equal(JSON.stringify(browser.example),JSON.stringify(example));
  const bad=structuredClone(example);bad.outcomes[0].behavior.refs=["missing"];
  const unapproved=structuredClone(example);delete unapproved.outcomes[1].decision.approval;
  for (const item of [example,bad,unapproved,{},null]){
    assert.equal(JSON.stringify(browser.validate(item)),JSON.stringify(validate(item)));
  }
});

// Small DOM double exercises controller state and events without browser dependencies.
// Not a substitute for running the optional real-browser checks.
function simulate(protocol) {
  class Element {
    constructor(tag){this.tag=tag;this.children=[];this.handlers={};this.attrs={};this.hidden=false;this.files=[];this.value="";this.text="";}
    set textContent(value){this.text=String(value);this.children=[];}
    get textContent(){return this.text+this.children.map(c=>c.textContent).join("");}
    append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
    replaceChildren(...nodes){this.children=[];this.text="";this.append(...nodes);}
    setAttribute(key,value){this.attrs[key]=value;}
    getAttribute(key){return this.attrs[key];}
    addEventListener(event,handler){(this.handlers[event]??=[]).push(handler);}
    async emit(event){for(const fn of this.handlers[event]??[])await fn({preventDefault(){}});}
    get childElementCount(){return this.children.length;}
    remove(){this.parent.children=this.parent.children.filter(child=>child!==this);}
    scrollIntoView(){this.scrolled=true;}
    focus(){this.focused=true;}
    querySelector(tag){return walk(this).find(n=>n.tag===tag);}
  }
  function walk(node){return [node,...node.children.flatMap(walk)];}
  const root=new Element("root");
  const ids=["home","download","reset","privacy-title","privacy-note","import-label","error","review","stats","outcomes","meta","detail","evidence-title","all-sources","sources","conflicts","status","question","mode"];
  for(const id of ids){const el=new Element("div");el.id=id;root.append(el);}
  const file=new Element("input");file.id="file";
  const get=id=>walk(root).find(n=>n.id===id)||null;
  get("import-label").append(file);
  const src=renderReview().split("<script>")[1].split("</script>")[0];
  vm.runInNewContext(src,{document:{getElementById:get,createElement:tag=>new Element(tag)},location:{protocol},TextDecoder});
  return {get,walk,file};
}
function localFile(data,size) {
  const bytes=Buffer.from(data);
  return {size:size??bytes.length,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};
}
test("controller navigation and evidence links use reviewed record and source IDs", async()=>{
  const {get,walk}=simulate("file:");
  assert.match(get("mode").textContent,/Fictional/);
  assert.equal(get("outcomes").children.length,3);
  await get("outcomes").children[1].emit("click");
  assert.match(get("detail").textContent,/Discovery accepted \(recorded\)/);
  const plan=walk(get("detail")).find(n=>n.tag==="a"&&n.textContent==="plan");
  await plan.emit("click");
  assert.equal(get("source-4").open,true);
  await get("all-sources").emit("click");
  assert.equal(get("sources").children.length,6);
  await get("all-sources").emit("click");
  assert.equal(get("sources").children.length,4);
});
test("controller local import, invalid data, hostile strings, reset and hosted import exclusion",async()=>{
  const {get,file,walk}=simulate("file:");
  const record=structuredClone(example); record.question="<img src=x onerror=alert(1)>";record.sources[0].locator="javascript:alert(1)";
  file.files=[localFile(JSON.stringify(record))];await file.emit("change");
  assert.equal(get("question").textContent,record.question);
  assert.equal(walk(get("question")).length,1);
  assert.equal(get("review").hidden,false);
  assert.match(get("mode").textContent,/Local record/);
  const link=walk(get("detail")).find(n=>n.tag==="a"&&n.textContent==="request");
  await link.emit("click");
  assert.match(get("source-0").textContent,/javascript:alert\(1\)/);
  assert.equal(walk(get("source-0")).filter(n=>n.tag==="a").length,0);
  file.files=[localFile("{}")];await file.emit("change");
  assert.equal(get("review").hidden,true);assert.match(get("error").textContent,/structural checks/);
  file.files=[localFile("{}",1024*1024+1)];await file.emit("change");
  assert.match(get("error").textContent,/1 MiB/);
  await get("reset").emit("click");
  assert.equal(get("review").hidden,false);assert.equal(get("question").textContent,example.question);
  const hosted=simulate("https:");
  assert.equal(hosted.get("file"),null);
  await hosted.get("reset").emit("click");
  assert.equal(hosted.get("outcomes").children.length,3);
});
