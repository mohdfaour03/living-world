import './style.css';
import { Simulation } from './sim/sim.ts';
import { MOD_KEYS, SEASONS, TICKS_PER_DAY, type ModKey, type Person } from './sim/types.ts';
import { describeChronicle, esc, fmtDay, fmtTime, occupation } from './sim/text.ts';
import { ACTIVITY_GROUPS, Renderer, SLOTS, type ColorMode } from './ui/render.ts';
import { Charts } from './ui/charts.ts';
import { buildingHTML, personHTML, wordsFrom } from './ui/inspector.ts';
import { SIGHTS, doing, icon, sights, tipHTML, townNowHTML, type Sight } from './ui/now.ts';
import { WorldMap } from './ui/worldmap.ts';
import { pinch } from './ui/pinch.ts';
import { RealmCharts } from './ui/realmCharts.ts';
import { overviewHTML, partyLabel, townHTML } from './ui/realmPanels.ts';
import { Realm } from './sim/realm.ts';
import { EVENT_KIND, realmText } from './sim/annals.ts';
import { analyseRealm } from './sim/realmPatterns.ts';
import { analyse, summarise, type Verdict } from './sim/patterns.ts';
import { loadRealm, saveRealm } from './sim/persist.ts';
import { orderHTML } from './ui/realmPanels.ts';
import { LINK_TEXT, type Links } from './sim/culture.ts';
import { creedShares } from './sim/creed.ts';
import { HELD_BACK, RULES as SETS, without } from './sim/rules.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const params = new URLSearchParams(location.search);
const num = (k: string, d: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number(params.get(k)) || d));
if (!params.has('all') && !import.meta.env.VITE_ALL) without(...HELD_BACK); // see rules.ts; VITE_ALL=1 builds a page with everything on, for looking at
// LORE: the word lore in the address turns watching and choosing on, for this page only. People then choose what to do next by what
// they have learned (docs/lore.md), and a click on a person shows what they know. The switch is in the address alone: a page opened
// without the word runs the old rules.
if (params.has('lore')) Object.assign(SETS.LORE ?? {}, { watch: true, choose: true });
wordsFrom(Object.values(import.meta.glob('./sim/deeds.ts', { eager: true }))[0]); // the towns' own names for deeds and needs, if that file is in this tree
let realm = new Realm({ seed: params.get('seed') ?? 'alder', towns: num('towns', 6, 1, 8), population: num('pop', 170, 60, 400) });
let sim: Simulation = realm.towns[0]; // the town being looked at
let view: 'world' | 'town' = 'world';
const world = new WorldMap($<HTMLCanvasElement>('world'));
const renderer = new Renderer($<HTMLCanvasElement>('map'));
const tip = $('tip');
const charts = new Charts($('charts'), tip);
const realmCharts = new RealmCharts($('realm-charts'), tip);

// ------------------------------------------------------------------ time control
const SPEEDS = [0, 6, 24, 96, 384, Infinity];
const SPEED_LABEL = ['Pause', '1×', '4×', '16×', '64×', 'Max'];
let speed = 1;
let ready = false;
let lastSpeed = 1;
let acc = 0;
let alpha = 1;
const speedsEl = $('speeds');
SPEED_LABEL.forEach((label, i) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.title = i === 0 ? 'Pause (Space)' : `Speed ${label} (key ${i})`;
  b.onclick = () => setSpeed(i);
  speedsEl.appendChild(b);
});
function setSpeed(i: number) {
  if (i > 0) lastSpeed = i;
  speed = i;
  [...speedsEl.children].forEach((c, k) => c.classList.toggle('on', k === i));
  if (i === 0 && ready) {
    // what is on screen should be the moment you stopped at
    refreshInspector();
    refreshLeft(true);
  }
}
setSpeed(1);

// ------------------------------------------------------------------ island and town
function setView(v: 'world' | 'town') {
  view = v;
  document.body.className = v;
  $('view-toggle').textContent = v === 'world' ? `Enter ${sim.townName}` : 'Island map';
  tip.style.display = 'none';
  chronSeen = -1;
  if (v === 'world') world.resize();
  else renderer.resize();
  buildFilters();
  buildGod();
  drawLegend();
  refreshInspector();
  refreshTop();
  refreshLeft(true);
}
function lookAt(i: number) {
  if (sim === realm.towns[i]) return;
  sim = realm.towns[i];
  renderer.setSim(sim);
  renderer.follow = false;
  chronSeen = -1;
}
function enterTown(i: number) {
  if (realm.ruined[i]) return;
  lookAt(i);
  world.selected = i;
  setView('town');
  help('town');
}
function selectTown(i: number) {
  world.selected = i;
  if (i >= 0 && !realm.ruined[i]) lookAt(i);
  $('view-toggle').textContent = `Enter ${sim.townName}`;
  $('right').scrollTop = 0;
  refreshInspector();
  refreshLeft(true);
}
$('view-toggle').onclick = () => (view === 'world' ? enterTown(sim.idx) : setView('world'));

// ------------------------------------------------------------------ selection
function selectPerson(p: Person | null, center = false) {
  renderer.selected = p;
  renderer.selectedBuilding = null;
  if (!p) renderer.follow = false;
  if (p && center && p.alive) renderer.centerOn(p.rx, p.ry);
  $('right').scrollTop = 0;
  refreshInspector();
}
function selectBuilding(id: number) {
  const b = sim.world.buildings[id];
  renderer.selected = null;
  renderer.follow = false;
  renderer.selectedBuilding = b;
  renderer.centerOn(b.x + b.w / 2, b.y + b.h / 2);
  $('right').scrollTop = 0;
  refreshInspector();
}
function refreshInspector() {
  const el = $('inspector');
  if (view === 'world') el.innerHTML = world.selected >= 0 ? townHTML(realm, world.selected) + '<p><a data-town="-1">Back to the whole island</a></p>' : overviewHTML(realm);
  else if (renderer.selected) el.innerHTML = personHTML(sim, renderer.selected, renderer.follow);
  else if (renderer.selectedBuilding) el.innerHTML = buildingHTML(sim, renderer.selectedBuilding);
  else el.innerHTML = townNowHTML(sim);
}
/** The next building of a kind after the one picked out now, going round. */
function jump(k: Sight) {
  const s = sights(sim);
  const list = k === 'up' && !s.up.length ? (s.mend.length ? s.mend : s.plot) : s[k];
  if (!list.length) return;
  const now = renderer.selectedBuilding?.id ?? -1;
  if (renderer.cam.zoom < 16) renderer.setZoom(16);
  selectBuilding((list.find((b) => b.id > now) ?? list[0]).id);
}

// the rows under the colours are buttons: a click, a tap or Enter
document.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-jump]');
  if (t) jump(t.dataset.jump as Sight);
});
// one delegated handler for every name, building link and action button that gets re-rendered
document.addEventListener('pointerdown', (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-p],[data-b],[data-act],[data-town]');
  if (!t) return;
  if (t.dataset.town !== undefined) {
    const i = Number(t.dataset.town);
    if (view === 'town') setView('world');
    selectTown(i);
    return e.preventDefault();
  }
  if (t.dataset.act?.startsWith('enter:')) {
    enterTown(Number(t.dataset.act.slice(6)));
    return e.preventDefault();
  }
  // a name may belong to someone in another town: go there
  if (t.dataset.p !== undefined || t.dataset.b !== undefined) {
    const w = t.dataset.w !== undefined ? Number(t.dataset.w) : sim.idx;
    if (w !== sim.idx) lookAt(w);
    if (view === 'world') setView('town');
  }
  if (t.dataset.p !== undefined) {
    selectPerson(sim.people[Number(t.dataset.p)], true);
  } else if (t.dataset.b !== undefined) {
    selectBuilding(Number(t.dataset.b));
  } else if (t.dataset.act) {
    const act = t.dataset.act;
    const p = renderer.selected;
    if (act === 'follow' && p) {
      renderer.follow = !renderer.follow;
      if (renderer.follow && renderer.cam.zoom < 32) renderer.setZoom(32);
    } else if (act === 'gift' && p) sim.gift(p, 100);
    else if (act === 'sicken' && p) sim.sicken(p);
    else if (act === 'heal' && p) sim.heal(p);
    else if (act.startsWith('trait:') && p) sim.toggleTrait(p, act.slice(6));
    else if (act.startsWith('color:')) setMode('trait', act.slice(6));
    refreshInspector();
  }
  e.preventDefault();
});

// ------------------------------------------------------------------ map interaction
const map = renderer.canvas;
let drag: { x: number; y: number; moved: boolean } | null = null;
pinch(map, {
  zoom: (x, y, f) => {
    const end = f < 1 && renderer.cam.zoom <= 4;
    renderer.zoomAt(x, y, f);
    return end;
  },
  pan: (dx, dy) => {
    if (renderer.follow) return; // whoever is followed stays in the middle
    renderer.cam.x -= dx / renderer.cam.zoom;
    renderer.cam.y -= dy / renderer.cam.zoom;
  },
  through: (_x, _y, inward) => {
    if (!inward) setView('world');
    return !inward;
  },
  stop: () => {
    drag = null;
    map.classList.remove('drag');
    tip.style.display = 'none';
  },
});
map.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, moved: false };
  map.setPointerCapture(e.pointerId);
});
map.addEventListener('pointermove', (e) => {
  const r = map.getBoundingClientRect();
  if (drag) {
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (drag.moved || Math.abs(dx) + Math.abs(dy) > 4) {
      drag.moved = true;
      map.classList.add('drag');
      renderer.follow = false;
      renderer.cam.x -= dx / renderer.cam.zoom;
      renderer.cam.y -= dy / renderer.cam.zoom;
      drag.x = e.clientX;
      drag.y = e.clientY;
      tip.style.display = 'none';
    }
    return;
  }
  const p = renderer.pickPerson(e.clientX - r.left, e.clientY - r.top, alpha);
  const b = p ? null : renderer.pickBuilding(e.clientX - r.left, e.clientY - r.top);
  if (p) tip.innerHTML = `<b>${esc(p.first)} ${esc(p.last)}</b>, ${Math.floor(sim.age(p))}<br><span class="dim">${esc(doing(sim, p))}</span>`;
  else if (b) tip.innerHTML = tipHTML(sim, b);
  tip.style.display = p || b ? 'block' : 'none';
  tip.style.left = `${e.clientX + 14}px`;
  tip.style.top = `${e.clientY + 14}px`;
});
map.addEventListener('pointerup', (e) => {
  const r = map.getBoundingClientRect();
  map.classList.remove('drag');
  if (drag && !drag.moved) {
    const p = renderer.pickPerson(e.clientX - r.left, e.clientY - r.top, alpha);
    if (p) selectPerson(p);
    else {
      const b = renderer.pickBuilding(e.clientX - r.left, e.clientY - r.top);
      if (b) selectBuilding(b.id);
      else selectPerson(null);
    }
  }
  drag = null;
});
map.addEventListener('pointerleave', () => (tip.style.display = 'none'));
map.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const r = map.getBoundingClientRect();
    if (e.deltaY > 0 && renderer.cam.zoom <= 4) return setView('world'); // zooming out of a town leads to the island
    renderer.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
  },
  { passive: false },
);

// the island: drag, zoom, pick a town or whoever is on the road
{
  const cv = world.canvas;
  let d: { x: number; y: number; moved: boolean } | null = null;
  const at = (e: MouseEvent): [number, number] => {
    const r = cv.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  pinch(cv, {
    zoom: (x, y, f) => world.zoomAt(x, y, f),
    pan: (dx, dy) => {
      world.cam.x -= dx / world.cam.zoom;
      world.cam.y -= dy / world.cam.zoom;
    },
    through: (x, y, inward) => {
      const i = inward ? world.pickTown(x, y) : -1;
      if (i >= 0) enterTown(i);
      return i >= 0;
    },
    stop: () => {
      d = null;
      cv.classList.remove('drag');
      tip.style.display = 'none';
    },
  });
  cv.addEventListener('pointerdown', (e) => {
    d = { x: e.clientX, y: e.clientY, moved: false };
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (d) {
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (d.moved || Math.abs(dx) + Math.abs(dy) > 4) {
        d.moved = true;
        cv.classList.add('drag');
        world.cam.x -= dx / world.cam.zoom;
        world.cam.y -= dy / world.cam.zoom;
        d.x = e.clientX;
        d.y = e.clientY;
        tip.style.display = 'none';
      }
      return;
    }
    const p = world.pickParty(...at(e));
    const i = p ? -1 : world.pickTown(...at(e));
    if (p) tip.innerHTML = partyLabel(realm, p);
    else if (i >= 0) tip.innerHTML = `<b>${esc(realm.towns[i].townName)}</b><br><span class="dim">${realm.ruined[i] ? 'abandoned' : 'click to read about it, double-click to enter'}</span>`;
    tip.style.display = p || i >= 0 ? 'block' : 'none';
    tip.style.left = `${e.clientX + 14}px`;
    tip.style.top = `${e.clientY + 14}px`;
  });
  cv.addEventListener('pointerup', (e) => {
    cv.classList.remove('drag');
    if (d && !d.moved) {
      const p = world.pickParty(...at(e));
      const lead = p?.people[0];
      if (lead) {
        lookAt(lead.w);
        setView('town');
        selectPerson(sim.people[lead.id]);
      } else selectTown(world.pickTown(...at(e)));
    }
    d = null;
  });
  cv.addEventListener('dblclick', (e) => {
    const i = world.pickTown(...at(e));
    if (i >= 0) enterTown(i);
  });
  cv.addEventListener('pointerleave', () => (tip.style.display = 'none'));
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    const past = world.zoomAt(...at(e), Math.exp(-e.deltaY * 0.0015));
    const i = past ? world.pickTown(...at(e)) : -1;
    if (i >= 0) enterTown(i);
  }, { passive: false });
}
window.addEventListener('resize', () => (view === 'world' ? world.resize() : renderer.resize()));
window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement).tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (e.code === 'Space') {
    e.preventDefault();
    setSpeed(speed === 0 ? lastSpeed : 0);
  } else if (e.key >= '1' && e.key <= '5') setSpeed(Number(e.key));
  else if (e.key === 'm') $('view-toggle').click();
  else if (e.key === 'b' && view === 'town') jump('up');
  else if (e.key === 'Escape') view === 'world' ? selectTown(-1) : selectPerson(null);
  else if (e.key === 'f' && renderer.selected) {
    renderer.follow = !renderer.follow;
    refreshInspector();
  }
});

// ------------------------------------------------------------------ colour legend
const MODES: [ColorMode, string][] = [
  ['look', 'People as they look'],
  ['activity', 'Colour by what they are doing'],
  ['mood', 'Colour by mood'],
  ['faith', 'Colour by faith in the town'],
  ['creed', 'Colour by creed'],
  ['health', 'Colour by health'],
  ['wealth', 'Colour by savings'],
  ['age', 'Colour by age'],
];
function setMode(mode: ColorMode, traitId = '') {
  renderer.mode = mode;
  renderer.traitId = traitId;
  const t = sim.traits.find((x) => x.id === traitId);
  if (t) renderer.traitColor = t.color;
  drawLegend();
}
function drawLegend() {
  const el = $('legend');
  let h = '<select aria-label="Colour people by">';
  for (const [m, label] of MODES) h += `<option value="${m}" ${renderer.mode === m ? 'selected' : ''}>${label}</option>`;
  for (const t of sim.traits)
    h += `<option value="trait:${t.id}" ${renderer.mode === 'trait' && renderer.traitId === t.id ? 'selected' : ''}>Colour by trait: ${esc(t.name)}</option>`;
  h += '</select>';
  const rampRow = (css: string, lo: string, hi: string) => `<div class="legend-ramp" style="background:${css}"></div><div class="legend-ends"><span>${lo}</span><span>${hi}</span></div>`;
  const div = 'linear-gradient(90deg,#eb6263,#6a6a6a,#338ced)';
  const seq = 'linear-gradient(90deg,#0e3d7e,#338ced,#cce3fd)';
  if (renderer.mode === 'look') h += '<div class="legend-row dim">Zoom in and the roofs come off.</div>';
  else if (renderer.mode === 'activity') for (const g of ACTIVITY_GROUPS) h += `<div class="legend-row"><i style="background:${g.color}"></i>${g.name}</div>`;
  else if (renderer.mode === 'mood') h += rampRow(div, 'miserable', 'content');
  else if (renderer.mode === 'faith') h += rampRow(div, 'bitter', 'trusting');
  else if (renderer.mode === 'creed') {
    for (const s of creedShares(sim).slice(0, 6)) h += `<div class="legend-row"><i style="background:${sim.creeds[s.id].color}"></i>${esc(sim.creeds[s.id].name)}</div>`;
    h += '<div class="legend-row"><i style="background:#8c8c8c"></i>No creed</div>';
  } else if (renderer.mode === 'health') h += rampRow(div, 'failing', 'healthy');
  else if (renderer.mode === 'wealth') h += rampRow(seq, 'penniless', '3,000c+');
  else if (renderer.mode === 'age') h += rampRow(seq, 'newborn', '80+');
  else {
    const t = sim.traits.find((x) => x.id === renderer.traitId);
    h += `<div class="legend-row"><i style="background:${t?.color ?? '#888'}"></i>Has the trait</div><div class="legend-row"><i style="background:#8c8c8c"></i>Does not</div>`;
  }
  el.innerHTML = h + '<div id="sights"></div>';
  sightsSeen = '';
  drawSights();
  el.querySelector('select')!.onchange = (e) => {
    const v = (e.target as HTMLSelectElement).value;
    if (v.startsWith('trait:')) setMode('trait', v.slice(6));
    else setMode(v as ColorMode);
  };
}

/** Under the colours: what is being built and what is falling down. Each row leads to the next one of its kind. */
let sightsSeen = '';
function drawSights() {
  const el = document.getElementById('sights');
  if (!el || view !== 'town') return;
  const s = sights(sim);
  const h = SIGHTS.filter((e) => s[e.k].length).map((e) => `<button data-jump="${e.k}" title="${e.how}. Click to go to the next one${e.k === 'up' ? ' (B)' : ''}." aria-label="${e.name}: ${s[e.k].length}. Go to the next one"><img alt="" src="${icon(e.k)}"><span>${e.name}</span><b>${s[e.k].length}</b></button>`).join('');
  if (h !== sightsSeen) el.innerHTML = sightsSeen = h;
}

// ------------------------------------------------------------------ left panel: tabs
let tab = 'chronicle';
$('tabs').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]');
  if (!b) return;
  tab = b.dataset.tab!;
  for (const c of $('tabs').children) c.classList.toggle('on', c === b);
  for (const s of document.querySelectorAll('.tab')) s.classList.toggle('on', s.id === `tab-${tab}`);
  refreshLeft(true);
});

// chronicle
const CAT: Record<string, string> = {
  birth: 'life', death: 'life', wedding: 'love', divorce: 'love', theft: 'crime', brawl: 'crime', eviction: 'crime', outbreak: 'health', outbreak_end: 'health',
  creed_new: 'faith', schism: 'faith', war: 'war', battle: 'war', battle_away: 'war', army_out: 'war', peace: 'war', conquest: 'war', revolt: 'war', outbreak_from: 'health',
  windfall: 'hand', trait: 'hand', famine: 'hand', protest: 'crime', protest_ignored: 'crime', concession: 'rule', mayor_falls: 'rule', election: 'rule', policy: 'rule', law: 'rule', law_gone: 'rule', regime: 'rule', coup: 'rule', new_ruler: 'rule', bandit_caught: 'crime',
  begun: 'build', built: 'build', raised: 'build', rebuilt: 'build', opened: 'build', fell: 'build', cart: 'build', boat: 'build', new_business: 'build', closed: 'build',
};
const FILTERS: [string, string][] = [['all', 'All'], ['build', 'Building, trade'], ['life', 'Births, deaths'], ['love', 'Love'], ['crime', 'Trouble'], ['war', 'War'], ['faith', 'Creeds'], ['rule', 'Laws, rulers'], ['health', 'Illness'], ['town', 'Town'], ['hand', 'Your hand']];
const WORLD_FILTERS: [string, string][] = [['all', 'All'], ['war', 'War'], ['ties', 'Alliances, quarrels'], ['land', 'Towns'], ['craft', 'Know-how'], ['belief', 'Creeds'], ['rule', 'Laws, rulers'], ['road', 'Roads']];
let chronFilter = 'all';
let chronSeen = -1;
const filtersEl = $('chron-filters');
function buildFilters() {
  chronFilter = 'all';
  filtersEl.innerHTML = '';
  for (const [k, label] of view === 'world' ? WORLD_FILTERS : FILTERS) {
  const b = document.createElement('button');
  b.textContent = label;
  b.classList.toggle('on', k === 'all');
  b.onclick = () => {
    chronFilter = k;
    [...filtersEl.children].forEach((c) => c.classList.toggle('on', c === b));
    chronSeen = -1;
    refreshLeft(true);
  };
  filtersEl.appendChild(b);
  }
}
function renderAnnals() {
  const c = realm.chronicle;
  const stamp = c.length ? c[c.length - 1].t * 1000 + c.length : 0;
  if (stamp === chronSeen) return;
  chronSeen = stamp;
  let h = '';
  let shown = 0;
  for (let i = c.length - 1; i >= 0 && shown < 150; i--) {
    const e = c[i];
    const kind = EVENT_KIND[e.c] ?? 'land';
    if (chronFilter !== 'all' && kind !== chronFilter) continue;
    if (chronFilter === 'all' && kind === 'road') continue; // robberies are daily business; they have their own filter
    if (world.selected >= 0 && e.a !== world.selected && e.b !== world.selected) continue;
    shown++;
    h += `<div class="news ${kind === 'ties' ? 'pact' : kind}"><i></i><div><time>${esc(fmtDay(Math.floor(e.t / TICKS_PER_DAY)))}</time>${realmText(realm, e)}</div></div>`;
  }
  $('chron-list').innerHTML = (world.selected >= 0 ? `<div class="count">Only events involving ${esc(realm.towns[world.selected].townName)}</div>` : '') + (h || '<div class="dim" style="padding:12px 0">Nothing of this kind has happened yet.</div>');
}
function renderChronicle() {
  if (view === 'world') return renderAnnals();
  const c = sim.chronicle;
  const stamp = c.length ? c[c.length - 1].t * 1000 + c.length : 0;
  if (stamp === chronSeen) return;
  chronSeen = stamp;
  let h = '';
  let shown = 0;
  for (let i = c.length - 1; i >= 0 && shown < 150; i--) {
    const e = c[i];
    const cat = CAT[e.c] ?? 'town';
    if (chronFilter !== 'all' && cat !== chronFilter) continue;
    shown++;
    h += `<div class="news ${cat}"><i></i><div><time>${esc(fmtDay(Math.floor(e.t / TICKS_PER_DAY)))}, ${fmtTime(e.t)}</time>${describeChronicle(sim, e)}</div></div>`;
  }
  $('chron-list').innerHTML = h || '<div class="dim" style="padding:12px 0">Nothing of this kind has happened yet.</div>';
}

// people
const SORTS: Record<string, (a: Person, b: Person) => number> = {
  name: (a, b) => a.last.localeCompare(b.last) || a.first.localeCompare(b.first),
  age: (a, b) => a.birthDay - b.birthDay,
  young: (a, b) => b.birthDay - a.birthDay,
  rich: (a, b) => b.money - a.money,
  poor: (a, b) => a.money - b.money,
  happy: (a, b) => b.mood - a.mood,
  sad: (a, b) => a.mood - b.mood,
  friends: (a, b) => friendCount(b) - friendCount(a),
  kids: (a, b) => b.children.length - a.children.length,
};
function friendCount(p: Person) {
  let n = 0;
  for (const r of p.rels.values()) if (r.friend) n++;
  return n;
}
function renderPeople() {
  const q = $<HTMLInputElement>('people-q').value.trim().toLowerCase();
  const sort = $<HTMLSelectElement>('people-sort').value;
  const gone = $<HTMLInputElement>('people-gone').checked;
  // from the island, search everyone; from a town (or with one selected), just its people
  const all = view === 'world' && world.selected < 0;
  const from = all ? realm.towns : [sim];
  const home = new Map<Person, Simulation>();
  for (const s of from) for (const p of gone ? s.people : s.living) if ((gone && !p.movedTo) || p.alive) home.set(p, s);
  let list = [...home.keys()];
  if (q) list = list.filter((p) => `${p.first} ${p.last}`.toLowerCase().includes(q) || occupation(home.get(p)!, p).toLowerCase().includes(q));
  list.sort(SORTS[sort]);
  const metric = (p: Person) =>
    sort === 'rich' || sort === 'poor' ? `${Math.round(p.money)}c`
    : sort === 'happy' || sort === 'sad' ? `${Math.round(p.mood * 100)}`
    : sort === 'friends' ? `${friendCount(p)} friends`
    : sort === 'kids' ? `${p.children.length} children`
    : `${Math.floor(sim.age(p))}`;
  let h = `<div class="count">${list.length} ${list.length === 1 ? 'person' : 'people'}${list.length > 150 ? ', showing the first 150' : ''}</div>`;
  for (const p of list.slice(0, 150)) {
    const sel = renderer.selected === p ? ' sel' : '';
    const dot = p.alive ? renderer.colorOf(p) : '#474747';
    const s = home.get(p)!;
    h += `<div class="prow${sel}" data-w="${s.idx}" data-p="${p.id}"><i style="background:${dot}"></i><span class="nm">${esc(p.first)} ${esc(p.last)}${p.gone === 'dead' ? ' †' : ''}<small>${all ? esc(s.townName) + ' \u00b7 ' : ''}${esc(occupation(s, p))}</small></span><em>${metric(p)}</em></div>`;
  }
  $('people-list').innerHTML = h;
}
$('people-q').addEventListener('input', renderPeople);
$('people-sort').addEventListener('change', renderPeople);
$('people-gone').addEventListener('change', renderPeople);

// patterns: how the town compares with regularities seen in real societies
const VERDICT: Record<Verdict, [string, string]> = {
  match: ['\u2713', 'Matches'],
  partial: ['\u25D0', 'Partly'],
  miss: ['\u2715', 'Does not match'],
  wait: ['\u2026', 'Not enough data yet'],
};
let patternsAt = 0;
function renderWorldPatterns() {
  const own = analyseRealm(realm);
  // each town is judged on its own, then counted, so one odd town cannot hide in an average
  const live = realm.live().filter((i) => realm.stats[i].pop >= 60);
  const each = live.map((i) => analyse(realm.towns[i]));
  let h = '<div class="pat-summary"><b>Does this world behave like a real one?</b></div>';
  h += '<p class="pat-note">Between-town patterns first, then how many towns match each pattern measured inside a town. Enter a town and open this tab again for its full results.</p><h3>Between towns</h3>';
  for (const p of own) {
    const [icon, label] = VERDICT[p.verdict];
    h += `<div class="pat ${p.verdict}"><div class="pat-head"><span class="badge"><i>${icon}</i>${label}</span><b>${esc(p.name)}</b></div>`;
    h += `<div class="pat-row"><span>Real world</span><div>${esc(p.real)}</div></div><div class="pat-row"><span>This world</span><div>${esc(p.measured)}</div></div>`;
    h += `<div class="pat-foot">${p.origin === 'mixed' ? 'Partly built in' : 'Emergent'} \u00b7 ${esc(p.source)}</div></div>`;
  }
  h += `<h3>Inside the towns (${live.length})</h3><table class="towns"><thead><tr><th>Pattern</th><th title="Matches">\u2713</th><th title="Partly">\u25D0</th><th title="Does not match">\u2715</th><th title="Not enough data">\u2026</th></tr></thead><tbody>`;
  if (each.length) each[0].forEach((p, k) => {
    const n = { match: 0, partial: 0, miss: 0, wait: 0 };
    for (const e of each) n[e[k].verdict]++;
    h += `<tr><td>${esc(p.name)}</td><td>${n.match || ''}</td><td>${n.partial || ''}</td><td class="bad">${n.miss || ''}</td><td class="dim">${n.wait || ''}</td></tr>`;
  });
  $('patterns').innerHTML = h + '</tbody></table>';
}
function renderPatterns(force = false) {
  const now = performance.now();
  if (!force && now - patternsAt < 5000) return;
  patternsAt = now;
  if (view === 'world') return renderWorldPatterns();
  const list = analyse(sim);
  const c = summarise(list);
  const judged = list.length - c.wait;
  let h = `<div class="pat-summary"><b>${c.match} of ${judged}</b> testable patterns match real societies`;
  h += `<span>${c.partial} partly, ${c.miss} not, ${c.wait} still waiting for data</span></div>`;
  h += '<p class="pat-note">Each check compares this town with a regularity documented in real societies. The pass marks were fixed from the research before measuring. "Emergent" means no rule asks for the pattern; "built in" means a rule encodes it directly, so a match only shows the rule works.</p>';
  let domain = '';
  for (const p of list) {
    if (p.domain !== domain) {
      domain = p.domain;
      h += `<h3>${esc(domain)}</h3>`;
    }
    const [icon, label] = VERDICT[p.verdict];
    h += `<div class="pat ${p.verdict}"><div class="pat-head"><span class="badge"><i>${icon}</i>${label}</span><b>${esc(p.name)}</b></div>`;
    h += `<div class="pat-row"><span>Real world</span><div>${esc(p.real)}</div></div>`;
    h += `<div class="pat-row"><span>This town</span><div>${esc(p.measured)}</div></div>`;
    h += `<div class="pat-foot">${p.origin === 'built in' ? 'Built in' : p.origin === 'mixed' ? 'Partly built in' : 'Emergent'} \u00b7 ${esc(p.source)}</div></div>`;
  }
  $('patterns').innerHTML = h;
}

// ------------------------------------------------------------------ world controls
const RULES: [keyof Simulation['params'], string, number, number, number, (v: number) => string][] = [
  ['taxRate', 'Income tax', 0, 0.5, 0.01, (v) => `${Math.round(v * 100)}%`],
  ['welfare', 'Welfare per day', 0, 10, 0.5, (v) => `${v}c`],
  ['fertility', 'Fertility', 0, 3, 0.1, (v) => `×${v.toFixed(1)}`],
  ['mortality', 'Mortality', 0.2, 5, 0.1, (v) => `×${v.toFixed(1)}`],
  ['sociability', 'Sociability', 0.2, 3, 0.1, (v) => `×${v.toFixed(1)}`],
  ['aggression', 'Quarrelsomeness', 0, 4, 0.1, (v) => `×${v.toFixed(1)}`],
  ['contagion', 'Contagion', 0, 5, 0.1, (v) => `×${v.toFixed(1)}`],
  ['harvest', 'Harvests', 0.2, 2, 0.05, (v) => `×${v.toFixed(2)}`],
  ['migration', 'Migration', 0, 4, 0.1, (v) => `×${v.toFixed(1)}`],
];
const EFFECT_LABEL: Record<ModKey, string> = {
  productivity: 'Work output', sociability: 'Seeks company', charm: 'Likeability', aggression: 'Quarrelsome', fertility: 'Fertility',
  longevity: 'Longevity', immunity: 'Resists illness', appetite: 'Appetite', learning: 'Learning speed',
};
const PRESETS: Record<string, Partial<Record<ModKey, number>>> = {
  'Custom': {},
  'Silver tongue': { charm: 1.8, sociability: 1.5 },
  'Iron constitution': { immunity: 3, longevity: 1.6 },
  'Tireless': { productivity: 1.6, appetite: 1.4, learning: 1.2 },
  'Hot-blooded': { aggression: 2.5, charm: 0.8 },
  'Fruitful': { fertility: 2.2 },
  'Frail genius': { learning: 2.2, productivity: 1.3, longevity: 0.6 },
};
const WORLD_FORM = () =>
  `<h3>Start a different world</h3><div class="row"><input id="new-seed" type="text" placeholder="Seed word" aria-label="Seed" value="${esc(realm.seedText)}"></div>` +
  `<label class="rule"><span>Towns</span><input type="range" id="new-towns" min="1" max="8" value="${realm.opts.towns}"><output></output></label>` +
  `<label class="rule"><span>People in each</span><input type="range" id="new-pop" min="80" max="400" step="10" value="${realm.opts.population}"><output></output></label>` +
  '<p>The same seed and settings always produce the same world and the same lives, until you intervene.</p><button id="new-go">Create world</button>' +
  '<h3>Keep this world</h3><p>Save everything to a file and pick it up later exactly where it stopped.</p><div class="row"><button id="save-go">Save to file</button><button id="load-go">Load from file</button><input id="load-file" type="file" accept=".json,application/json" hidden></div><p id="save-msg"></p>';
function wireWorldForm() {
  for (const id of ['new-towns', 'new-pop']) {
    const input = $<HTMLInputElement>(id);
    const show = () => (input.parentElement!.querySelector('output')!.textContent = input.value);
    input.oninput = show;
    show();
  }
  $('new-go').onclick = () => {
    const seed = $<HTMLInputElement>('new-seed').value.trim() || 'alder';
    const towns = Number($<HTMLInputElement>('new-towns').value);
    const pop = Number($<HTMLInputElement>('new-pop').value);
    adoptRealm(new Realm({ seed, towns, population: pop }));
    history.replaceState(null, '', `?seed=${encodeURIComponent(seed)}&towns=${towns}&pop=${pop}`);
  };
  $('save-go').onclick = () => {
    const blob = new Blob([saveRealm(realm)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `world-${realm.seedText.replace(/[^a-z0-9]+/gi, '-')}-year-${sim.year}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    $('save-msg').textContent = `Saved year ${sim.year} (${(blob.size / 1e6).toFixed(1)} MB).`;
  };
  $('load-go').onclick = () => $<HTMLInputElement>('load-file').click();
  $<HTMLInputElement>('load-file').onchange = async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      adoptRealm(loadRealm(await file.text()));
      $('save-msg').textContent = `Loaded year ${sim.year}.`;
    } catch (err) {
      $('save-msg').textContent = err instanceof Error ? err.message : 'That file could not be loaded.';
    }
  };
}
function buildWorldGod() {
  const el = $('god');
  const opts = (sel: number) => realm.live().map((i) => `<option value="${i}" ${i === sel ? 'selected' : ''}>${esc(realm.towns[i].townName)}</option>`).join('');
  const [a, b] = realm.live();
  let h = '<h3>Acts of an unseen hand</h3><p>Reach into the world and see what it does to people who never saw you.</p>';
  h += '<div class="row"><button data-world="drought">Send a drought</button><button data-world="plenty">Bless every harvest</button></div>';
  h += `<div class="row"><select id="hand-a" aria-label="First town">${opts(a)}</select><select id="hand-b" aria-label="Second town">${opts(b ?? a)}</select></div>`;
  h += '<div class="row"><button data-world="war">Set them at war</button><button data-world="peace">Make peace</button><button data-world="ally">Bind them as allies</button><button data-world="plague">Plague in the first</button></div><p id="hand-msg"></p>';
  h += '<p>To change one town\u2019s rules, or give its people a new trait, enter it and open this tab.</p>';
  h += '<h3>What drives what</h3><p>Every part of this world pushes on the others. Cut a connection and see what the island turns into without it.</p>';
  for (const k of Object.keys(LINK_TEXT) as (keyof Links)[]) h += `<label class="check link"><input type="checkbox" data-link="${k}"${realm.links[k] ? ' checked' : ''}><span>${esc(LINK_TEXT[k][0])}<small>${esc(LINK_TEXT[k][1])}</small></span></label>`;
  el.innerHTML = h + WORLD_FORM();
  wireWorldForm();
  el.querySelectorAll<HTMLInputElement>('[data-link]').forEach((box) => {
    box.onchange = () => {
      const k = box.dataset.link as keyof Links;
      realm.links[k] = box.checked;
      realm.event('hand', 0, { s: `${box.checked ? 'restored' : 'cut'} a law of nature: \u201c${LINK_TEXT[k][0].toLowerCase()}\u201d` });
      chronSeen = -1;
    };
  });
  el.querySelectorAll<HTMLButtonElement>('[data-world]').forEach((btn) => {
    btn.onclick = () => {
      const x = Number($<HTMLSelectElement>('hand-a').value);
      const y = Number($<HTMLSelectElement>('hand-b').value);
      const A = realm.towns[x];
      const B = realm.towns[y];
      const say = (s: string) => ($('hand-msg').textContent = s);
      const k = btn.dataset.world;
      if (k === 'drought') {
        for (const i of realm.live()) realm.towns[i].famine(20);
        realm.event('drought', x, { n: 20 });
        say('The rain has stopped.');
      } else if (k === 'plenty') {
        for (const i of realm.live()) for (const f of realm.towns[i].world.byType.farm) f.stockFood += 60;
        realm.event('hand', x, { s: 'filled every granary overnight' });
        say('Every granary is full.');
      } else if (k === 'plague') {
        A.startOutbreak(true);
        realm.event('hand', x, { s: `loosed ${A.outbreak!.name} on ${A.townName}` });
        say(`${A.outbreak!.name} is loose in ${A.townName}.`);
      } else if (x === y) say('Choose two different towns.');
      else if (k === 'war') say(realm.declare(realm.root(x), realm.root(y), 'a hatred nobody can explain') ? `${A.townName} marches on ${B.townName}.` : 'They cannot fight: they are already at war, or one rules the other.');
      else if (k === 'peace') say(realm.makePeace(x, y) ? 'They have laid down their arms.' : 'They are not at war.');
      else if (k === 'ally') {
        realm.befriend(x, y);
        say(`${A.townName} and ${B.townName} are sworn friends.`);
      }
      chronSeen = -1;
      refreshLeft(true);
      refreshInspector();
    };
  });
}
function buildGod() {
  if (view === 'world') return buildWorldGod();
  const el = $('god');
  let h = '<h3>Town council</h3><div id="council"></div><label class="check" style="margin:6px 0 2px"><input id="self-rule" type="checkbox"' + (sim.selfRule ? ' checked' : '') + '> the town makes its own laws and sets its own taxes</label>';
  h += '<h3>Rules of this world</h3><p>Change them at any time and watch what the town does. While the council governs, it will pull tax and welfare back toward what its ruler stands for.</p>';
  for (const [key, label, min, max, step] of RULES)
    h += `<label class="rule"><span>${label}</span><input type="range" data-rule="${key}" min="${min}" max="${max}" step="${step}" value="${sim.params[key]}"><output></output></label>`;
  h += '<h3>Acts of an unseen hand</h3><div class="row">';
  h += '<button data-god="plague">Loose a plague</button><button data-god="famine">Blight the fields</button><button data-god="festival">Call a festival</button><button data-god="windfall">Rain coins (50c each)</button></div>';
  h += '<h3>Introduce a new trait</h3><p>Give part of the population a characteristic of your own design. Children can inherit it, so you can watch it spread or die out.</p>';
  h += '<div class="row"><input id="trait-name" type="text" maxlength="24" placeholder="Name, e.g. Moon-touched" aria-label="Trait name"><select id="trait-preset" aria-label="Preset">';
  for (const k of Object.keys(PRESETS)) h += `<option>${k}</option>`;
  h += '</select></div>';
  h += '<label class="rule"><span>Share of people</span><input type="range" id="trait-share" min="1" max="100" value="15"><output></output></label>';
  h += '<label class="rule"><span>Passed to children</span><input type="range" id="trait-herit" min="0" max="100" value="60"><output></output></label>';
  for (const k of MOD_KEYS) h += `<label class="rule"><span>${EFFECT_LABEL[k]}</span><input type="range" data-effect="${k}" min="0.25" max="3" step="0.05" value="1"><output></output></label>`;
  h += '<button class="primary" id="trait-go">Release into the population</button><div id="trait-list"></div>';
  h += WORLD_FORM();
  el.innerHTML = h;
  wireWorldForm();

  const sync = (input: HTMLInputElement) => {
    const out = input.parentElement!.querySelector('output')!;
    const v = Number(input.value);
    if (input.dataset.rule) out.textContent = RULES.find((r) => r[0] === input.dataset.rule)![5](v);
    else if (input.dataset.effect) out.textContent = `×${v.toFixed(2)}`;
    else out.textContent = `${v}%`;
  };
  el.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((input) => {
    if (input.id.startsWith('new-')) return;
    sync(input);
    input.addEventListener('input', () => {
      sync(input);
      if (input.dataset.rule) sim.params[input.dataset.rule as keyof Simulation['params']] = Number(input.value);
    });
  });
  el.querySelectorAll<HTMLButtonElement>('[data-god]').forEach((b) => {
    b.onclick = () => {
      const k = b.dataset.god;
      if (k === 'plague') sim.startOutbreak(true);
      else if (k === 'famine') sim.famine(14);
      else if (k === 'festival') sim.holdFestival();
      else if (k === 'windfall') sim.windfall(50);
      chronSeen = -1;
    };
  });
  $<HTMLSelectElement>('trait-preset').onchange = (e) => {
    const name = (e.target as HTMLSelectElement).value;
    const preset = PRESETS[name];
    el.querySelectorAll<HTMLInputElement>('[data-effect]').forEach((input) => {
      input.value = String(preset[input.dataset.effect as ModKey] ?? 1);
      sync(input);
    });
    if (name !== 'Custom') $<HTMLInputElement>('trait-name').value = name;
  };
  $('trait-go').onclick = () => {
    const effects: Partial<Record<ModKey, number>> = {};
    el.querySelectorAll<HTMLInputElement>('[data-effect]').forEach((input) => {
      const v = Number(input.value);
      if (Math.abs(v - 1) > 0.01) effects[input.dataset.effect as ModKey] = v;
    });
    const name = $<HTMLInputElement>('trait-name').value.trim() || `Trait ${sim.traits.length + 1}`;
    const t = sim.introduceTrait(
      { name, color: SLOTS[sim.traits.length % SLOTS.length], heritability: Number($<HTMLInputElement>('trait-herit').value) / 100, effects },
      Number($<HTMLInputElement>('trait-share').value) / 100,
    );
    $<HTMLInputElement>('trait-name').value = '';
    renderTraits();
    setMode('trait', t.id);
    chronSeen = -1;
  };
  $<HTMLInputElement>('self-rule').onchange = (e) => (sim.selfRule = (e.target as HTMLInputElement).checked);
  renderTraits();
}
function renderCouncil() {
  const el = document.getElementById('council');
  if (!el) return;
  let h = orderHTML(sim, (id) => `<a data-p="${id}">${esc(sim.people[id].first)} ${esc(sim.people[id].last)}</a>`);
  if (sim.mayor < 0) h += '<div class="facts">Nobody is in charge just now</div>';
  h += `<div class="facts dim">${sim.charter.term && sim.nextElection > sim.day ? `Next change of ruler due ${esc(fmtDay(sim.nextElection))}` : 'The ruler serves for life'}</div>`;
  if (sim.protest) h += `<div class="facts bad">A protest is under way in Market Square (${sim.protest.attended} there so far)</div>`;
  el.innerHTML = h;
  // keep the sliders honest when the council, not you, has moved them
  for (const key of ['taxRate', 'welfare'] as const) {
    const input = document.querySelector<HTMLInputElement>(`input[data-rule="${key}"]`);
    if (!input || document.activeElement === input) continue;
    input.value = String(sim.params[key]);
    input.parentElement!.querySelector('output')!.textContent = RULES.find((r) => r[0] === key)![5](sim.params[key]);
  }
}
function renderTraits() {
  renderCouncil();
  const el = document.getElementById('trait-list');
  if (!el) return;
  const n = sim.living.length || 1;
  let h = '';
  for (const t of sim.traits) {
    const have = sim.living.filter((p) => p.alive && p.custom.includes(t.id)).length;
    const fx = MOD_KEYS.filter((k) => t.effects[k] !== undefined).map((k) => `${EFFECT_LABEL[k].toLowerCase()} ×${t.effects[k]!.toFixed(2)}`);
    h += `<div class="trait-row"><div><i style="display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px;background:${t.color}"></i>${esc(t.name)} · ${have} people (${Math.round((have / n) * 100)}%)<small>${fx.join(', ') || 'no effect, just a mark'} · since ${esc(fmtDay(t.introducedDay))}</small></div><button data-act="color:${t.id}">Show on map</button></div>`;
  }
  el.innerHTML = h;
}

function adoptRealm(next: Realm) {
  realm = next;
  sim = realm.towns[0];
  world.setRealm(realm);
  renderer.setSim(sim);
  renderer.follow = false;
  renderer.mode = 'look';
  acc = 0;
  setView('world');
}

/** A line of help over the map, once for the island and once for the first town somebody walks into. */
const HELP = {
  world: 'Every cart, column and town here is made of real simulated people. Click or tap to inspect. Scroll or pinch to zoom, all the way into a town. Space pauses.',
  town: 'A bar over a building shows how far it has got: yellow if somebody is at it today, grey if it stands still. The rows at the bottom left take you to building sites and ruins, or press B.',
};
const helped = new Set<string>();
let helpEnds = 0;
function help(k: keyof typeof HELP) {
  if (helped.has(k)) return;
  helped.add(k);
  const el = $('help');
  el.textContent = HELP[k];
  el.classList.remove('gone');
  clearTimeout(helpEnds);
  helpEnds = window.setTimeout(() => el.classList.add('gone'), 14000);
}

// ------------------------------------------------------------------ periodic refresh
function refreshTop() {
  $('town').textContent = view === 'world' ? 'The island' : sim.townName;
  $('date').textContent = fmtDay(sim.day);
  $('time').textContent = fmtTime(sim.tick);
  const hr = sim.hour;
  $('daypart').textContent = hr < 5.5 ? 'Night' : hr < 12 ? 'Morning' : hr < 17.5 ? 'Afternoon' : hr < 21.5 ? 'Evening' : 'Night';
  const s = sim.history[sim.history.length - 1];
  const price = sim.world.byType.market[0]?.priceFood ?? 0;
  const stat = (v: string, label: string) => `<div class="stat"><b>${v}</b><span>${label}</span></div>`;
  if (view === 'world') {
    const live = realm.live();
    const pop = live.reduce((n, i) => n + realm.stats[i].pop, 0);
    const avg = (f: (i: number) => number) => live.reduce((n, i) => n + f(i) * realm.stats[i].pop, 0) / Math.max(1, pop);
    $('stats').innerHTML =
      stat(String(pop), 'people') +
      stat(String(live.length), 'towns') +
      stat(`${Math.round(avg((i) => realm.towns[i].history[realm.towns[i].history.length - 1].mood) * 100)}`, 'mood') +
      stat(String(realm.wars.filter((w) => w.end < 0).length), 'wars') +
      stat(String(realm.parties.length), 'on the road') +
      stat(String(realm.totals.warDead), 'killed in war') +
      stat(SEASONS[sim.season], `year ${sim.year}`);
    return;
  }
  $('stats').innerHTML =
    stat(String(sim.living.filter((p) => p.alive).length), 'people') +
    stat(`${Math.round(s.mood * 100)}`, 'mood') +
    stat(`${Math.round(s.employed * 100)}%`, 'in work') +
    stat(`${price.toFixed(2)}c`, 'food price') +
    stat(`${Math.round(sim.treasury)}c`, 'treasury') +
    stat(`${sim.totals.births} / ${sim.totals.deaths}`, 'born / died') +
    stat(SEASONS[sim.season], `year ${sim.year}`);
}
function refreshLeft(force = false) {
  if (tab === 'chronicle') renderChronicle();
  else if (tab === 'people') renderPeople();
  else if (tab === 'charts') view === 'world' ? realmCharts.update(realm, world.selected) : charts.update(sim);
  else if (tab === 'patterns') renderPatterns(force);
  else if (tab === 'god' && force) renderTraits();
}
let slow = 0;
setInterval(() => {
  refreshTop();
  // someone being followed has moved to another town: go with them
  const gone = view === 'town' && renderer.selected?.movedTo && renderer.follow ? renderer.selected.movedTo : null;
  if (gone) {
    lookAt(gone.w);
    setView('town');
    selectPerson(sim.people[gone.id], true);
    renderer.follow = true;
  }
  if (view === 'world' || !(renderer.selected || renderer.selectedBuilding) ? slow % 4 === 0 : true) {
    // keep the close-up live, but do not yank the page from under a reader who has paused
    if (speed > 0) refreshInspector();
  }
  if (++slow % 2 === 0 && speed > 0) refreshLeft();
  if (slow % 4 === 0) drawSights();
  if (slow % 8 === 0 && tab === 'god') renderTraits();
}, 250);

// ------------------------------------------------------------------ main loop
let last = performance.now();
function frame(now: number) {
  const dt = Math.min(100, now - last);
  last = now;
  const tps = SPEEDS[speed];
  if (tps === Infinity) {
    const t0 = performance.now();
    while (performance.now() - t0 < 13) realm.step();
    alpha = 1;
  } else if (tps > 0) {
    acc += (dt * tps) / 1000;
    const t0 = performance.now();
    while (acc >= 1 && performance.now() - t0 < 13) {
      realm.step();
      acc -= 1;
    }
    if (acc > 4) acc = 0; // could not keep up: drop the backlog rather than spiral
    alpha = tps <= 24 ? Math.min(1, acc) : 1;
  }
  if (view === 'world') world.draw();
  else renderer.draw(alpha, tps > 0 && tps <= 96);
  requestAnimationFrame(frame);
}

adoptRealm(realm);
ready = true;
requestAnimationFrame(frame);
help('world');

// handy for poking at the world from the browser console
Object.assign(window, { town: { get realm() { return realm; }, get sim() { return sim; }, renderer, world, enterTown, setView } });
