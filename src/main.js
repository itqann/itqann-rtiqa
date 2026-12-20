import { createWorld } from "./game/world.js";
import { ITEMS, STATION, canSolve, collect, createState, move, points, restore, solve } from "./core/mission.js";
import { strings } from "./core/locale.js";
import "./style.css";

const STORAGE = "rtiqa-world:training:v1";
const LANGUAGE = "rtiqa-world:language";
const get = key => { try { return localStorage.getItem(key); } catch { return null; } };
const put = (key,value) => { try { localStorage.setItem(key,value); } catch { /* local storage is optional */ } };
let state = restore(get(STORAGE));
let language = get(LANGUAGE) === "en" ? "en" : "ar";
let world = null;
const app = document.querySelector("#app");
app.innerHTML = `
  <main class="shell">
    <header class="header">
      <div class="brand"><span class="mark" aria-hidden="true">R</span><div><h1 id="title"></h1><p id="subtitle"></p></div></div>
      <div class="header-actions"><span id="local" class="local"></span><button id="language" type="button"></button></div>
    </header>
    <section id="play" class="play" aria-label="3D training world">
      <div id="viewport" class="viewport"></div>
      <div class="mission hud"><span class="eyebrow" id="objective"></span><strong id="status" role="status"></strong><div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="4" aria-valuenow="0"><div id="progress"></div></div></div>
      <div class="radar hud" aria-label="Training minimap"><svg id="map" viewBox="0 0 100 100" role="img" aria-label="Player and mission items"><rect x="2" y="2" width="96" height="96" rx="7" fill="#22413f"/><path d="M50 3V97M3 50H97" stroke="#57746a" stroke-width="6"/><g id="map-items"></g><circle id="map-player" r="4" fill="white" stroke="#122d2b" stroke-width="1.5"/></svg></div>
      <div class="controls" dir="ltr"><div class="dpad" role="group" aria-label="Movement">
        <button type="button" data-direction="up" class="up" aria-label="Forward">▲</button><button type="button" data-direction="left" class="left" aria-label="Left">◀</button><button type="button" data-direction="down" class="down" aria-label="Back">▼</button><button type="button" data-direction="right" class="right" aria-label="Right">▶</button>
      </div><button type="button" id="interact" class="interact" disabled></button></div>
      <div id="renderer-error" hidden role="alert"></div>
    </section>
    <footer class="footer"><section class="bag"><h2 id="bag-title"></h2><div id="items" class="items"></div></section><section class="score"><span id="point-label"></span><strong id="xp">0</strong><button id="restart" type="button"></button></section></footer>
    <p id="hint" class="hint"></p>
  </main>
  <dialog id="puzzle"><div class="dialog-body"><span class="eyebrow" id="station-name"></span><h2 id="question"></h2><p id="lesson"></p><div class="answers"><button data-answer="closed-circuit"></button><button data-answer="open-circuit"></button><button data-answer="no-circuit"></button></div><p id="feedback" role="status"></p><button id="close-puzzle"></button></div></dialog>
  <dialog id="reset"><div class="dialog-body"><h2 id="reset-question"></h2><div class="reset-actions"><button id="confirm-reset"></button><button id="cancel-reset"></button></div></div></dialog>`;
const $ = id => document.getElementById(id);
const icon = { notebook:"📓", pencil:"✏️", battery:"🔋", wire:"🧰" };
const coords = n => 50+n*2.4;
const pressed = new Set(), pointers = new Map();
const dialogOpen = () => $("puzzle").open || $("reset").open;
const save = () => put(STORAGE, JSON.stringify(state));
function updateText() {
  const s = strings[language];
  document.documentElement.lang=language; document.documentElement.dir=language==="ar"?"rtl":"ltr";
  document.title=s.title;
  for(const [id,key] of Object.entries({title:"title",subtitle:"subtitle",local:"local",language:"language",objective:"objective","bag-title":"bag","point-label":"points",restart:"restart",hint:"help","station-name":"stationName",question:"ask",lesson:"lesson","close-puzzle":"close","reset-question":"resetQuestion","confirm-reset":"restart","cancel-reset":"cancel"})) $(id).textContent=s[key];
  $("hint").textContent += " "+s.touch;
  $("renderer-error").textContent=s.renderError;
  const answers=["closed","open","none"];
  document.querySelectorAll("[data-answer]").forEach((button,i)=>button.textContent=s[answers[i]]);
  $("feedback").textContent="";
  updateHUD();
}
function updateHUD(){
  const s=strings[language];
  const count=state.inventory.length;
  $("status").textContent=state.complete?s.done:count===ITEMS.length?s.station:s.collect;
  $("xp").textContent=points(state);
  $("progress").style.width=(count/ITEMS.length*100)+"%";
  document.querySelector(".meter").setAttribute("aria-valuenow",String(count));
  $("interact").textContent=canSolve(state)?s.stationReady:s.action;
  $("interact").disabled=!canSolve(state);
  $("items").replaceChildren(...ITEMS.map(item=>{
    const chip=document.createElement("div");
    chip.className="item"+(state.inventory.includes(item.id)?" collected":"");
    chip.textContent=icon[item.id]+" "+s[item.id];
    chip.setAttribute("aria-label",s[item.id]+(state.inventory.includes(item.id)?" ✓":""));
    return chip;
  }));
  $("map-items").replaceChildren(...[...ITEMS.filter(item=>!state.inventory.includes(item.id)),{...STATION,id:"station"}].map(item=>{
    const dot=document.createElementNS("http://www.w3.org/2000/svg","circle");
    dot.setAttribute("cx",coords(item.x)); dot.setAttribute("cy",coords(item.z)); dot.setAttribute("r",item.id==="station"?"5":"3");
    dot.setAttribute("fill",item.id==="station"?"#66edbf":"#ffcf70"); return dot;
  }));
}
function updatePosition(){
  $("map-player").setAttribute("cx",coords(state.position.x)); $("map-player").setAttribute("cy",coords(state.position.z));
  const can=canSolve(state), button=$("interact");
  if(button.disabled===can){button.disabled=!can;button.textContent=can?strings[language].stationReady:strings[language].action;}
}
const keyDirections={ArrowUp:"up",w:"up",ArrowDown:"down",s:"down",ArrowLeft:"left",a:"left",ArrowRight:"right",d:"right"};
function clearInput(){pressed.clear();pointers.clear();document.querySelectorAll("[data-direction]").forEach(el=>el.classList.remove("held"));}
function openChallenge(){if(!canSolve(state)||dialogOpen())return;clearInput();$("feedback").textContent="";$("puzzle").showModal();}
window.addEventListener("keydown",event=>{
  if(dialogOpen())return;
  const dir=keyDirections[event.key]??keyDirections[event.key.toLowerCase()];
  if(dir){event.preventDefault();pressed.add(dir);}
  else if(event.key.toLowerCase()==="e"){event.preventDefault();openChallenge();}
});
window.addEventListener("keyup",event=>{const dir=keyDirections[event.key]??keyDirections[event.key.toLowerCase()];if(dir)pressed.delete(dir);});
window.addEventListener("blur",clearInput);
document.addEventListener("visibilitychange",()=>{clearInput();if(document.hidden)save();});
window.addEventListener("pagehide",save);
document.querySelectorAll("[data-direction]").forEach(button=>{
  const release=event=>{pointers.delete(event.pointerId);button.classList.remove("held");};
  button.addEventListener("pointerdown",event=>{event.preventDefault();button.setPointerCapture(event.pointerId);pointers.set(event.pointerId,button.dataset.direction);button.classList.add("held");});
  button.addEventListener("pointerup",release);button.addEventListener("pointercancel",release);button.addEventListener("lostpointercapture",release);
});
$("interact").addEventListener("click",openChallenge);
$("close-puzzle").addEventListener("click",()=>$("puzzle").close());
document.querySelectorAll("[data-answer]").forEach(button=>button.addEventListener("click",()=>{
  const next=solve(state,button.dataset.answer);
  if(next===state){$("feedback").textContent=strings[language].incorrect;return;}
  state=next;save();updateHUD();$("puzzle").close();
}));
$("restart").addEventListener("click",()=>{clearInput();$("reset").showModal();});
$("cancel-reset").addEventListener("click",()=>$("reset").close());
$("confirm-reset").addEventListener("click",()=>{state=createState();save();updateHUD();$("reset").close();});
$("language").addEventListener("click",()=>{language=language==="ar"?"en":"ar";put(LANGUAGE,language);updateText();$("language").blur();});
for(const id of ["puzzle","reset"]) $(id).addEventListener("close",()=>{clearInput();document.activeElement?.blur();});
updateText(); updatePosition();
try { world=createWorld($("viewport")); world.render(state,-1); } catch(error) {
  console.error("Rtiqa World renderer initialization failed",error);
  $("renderer-error").hidden=false;
}
let previous=performance.now(),lastSaved=previous;
function frame(now){
  const dt=(now-previous)/1000; previous=now;
  if(!dialogOpen()&&world){
    const active=new Set([...pressed,...pointers.values()]);
    const dx=Number(active.has("right"))-Number(active.has("left"));
    const dz=Number(active.has("down"))-Number(active.has("up"));
    state=move(state,dx,dz,dt);
    const before=state.inventory.length;
    for(const item of ITEMS) state=collect(state,item.id);
    if(before!==state.inventory.length){save();updateHUD();}
    updatePosition();
  }
  if(world)world.render(state,now);
  if(now-lastSaved>1000){save();lastSaved=now;}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
