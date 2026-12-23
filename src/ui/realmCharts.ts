// One line per town, on a shared time axis. The selected town is drawn strongly, the rest recede.
import type { Realm } from '../sim/realm.ts';
import type { Sample } from '../sim/types.ts';
import { esc, fmtDay } from '../sim/text.ts';
import { SLOTS } from './render.ts';

const DEFS: { title: string; f: (s: Sample) => number; fmt: (v: number) => string; zero?: boolean }[] = [
  { title: 'Population', f: (s) => s.pop, fmt: (v) => String(Math.round(v)), zero: true },
  { title: 'Price of food', f: (s) => s.foodPrice, fmt: (v) => `${v.toFixed(2)}c`, zero: true },
  { title: 'Average savings per adult', f: (s) => s.wealth, fmt: (v) => `${Math.round(v)}c`, zero: true },
  { title: 'Average mood', f: (s) => s.mood, fmt: (v) => `${Math.round(v * 100)}%` },
  { title: 'Faith in the town', f: (s) => s.faith, fmt: (v) => `${Math.round(v * 100)}%` },
  { title: 'Inequality of savings (Gini)', f: (s) => s.gini, fmt: (v) => v.toFixed(2) },
  { title: 'Share following the main creed', f: (s) => s.creed ?? 0, fmt: (v) => `${Math.round(v * 100)}%`, zero: true },
  { title: 'People ill', f: (s) => s.sick, fmt: (v) => String(Math.round(v)), zero: true },
];
const color = (i: number) => SLOTS[i] ?? '#9c9c9c';

export class RealmCharts {
  private items: { cv: HTMLCanvasElement; def: (typeof DEFS)[number]; hover: number }[] = [];
  private legend: HTMLElement;
  private tip: HTMLElement;
  private R!: Realm;
  private focus = -1;
  constructor(root: HTMLElement, tip: HTMLElement) {
    this.tip = tip;
    this.legend = document.createElement('div');
    this.legend.className = 'chart-legend realm-legend';
    root.appendChild(this.legend);
    for (const def of DEFS) {
      const el = document.createElement('div');
      el.className = 'chart';
      el.innerHTML = `<div class="chart-head"><span class="chart-title">${esc(def.title)}</span></div><canvas style="height:96px"></canvas>`;
      root.appendChild(el);
      const it = { cv: el.querySelector('canvas')!, def, hover: -1 };
      it.cv.addEventListener('mousemove', (e) => {
        const r = it.cv.getBoundingClientRect();
        it.hover = (e.clientX - r.left) / r.width;
        this.one(it, e.clientX, e.clientY);
      });
      it.cv.addEventListener('mouseleave', () => {
        it.hover = -1;
        this.tip.style.display = 'none';
        this.one(it);
      });
      this.items.push(it);
    }
  }
  update(R: Realm, focus: number) {
    this.R = R;
    this.focus = focus;
    const h = R.towns.map((t, i) => `<span class="${focus === i ? 'on' : ''}" data-town="${i}"><i style="background:${color(i)}"></i>${esc(t.townName)}${R.ruined[i] ? ' (abandoned)' : ''}</span>`).join('');
    if (this.legend.innerHTML !== h) this.legend.innerHTML = h;
    for (const it of this.items) this.one(it);
  }
  private one(it: (typeof this.items)[number], mx = 0, my = 0) {
    const R = this.R;
    const cv = it.cv;
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth || 260;
    const h = 96;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const [L, Rt, T, B] = [2, 44, 8, 6];
    const pw = w - L - Rt;
    const ph = h - T - B;
    let lo = it.def.zero ? 0 : Infinity;
    let hi = -Infinity;
    const end = Math.max(1, R.day);
    for (const t of R.towns) for (const s of t.history) {
      const v = it.def.f(s);
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    if (!(hi > lo)) hi = lo + 1;
    hi += (hi - lo) * 0.06;
    const X = (d: number) => L + (d / end) * pw;
    const Y = (v: number) => T + ph - ((v - lo) / (hi - lo)) * ph;
    g.strokeStyle = '#2a2f3a';
    g.fillStyle = '#9aa3b2';
    g.font = '10px system-ui, sans-serif';
    g.textBaseline = 'middle';
    for (const v of [lo, hi - (hi - lo) * 0.06]) {
      const y = Math.round(Y(v)) + 0.5;
      g.beginPath();
      g.moveTo(L, y);
      g.lineTo(L + pw, y);
      g.stroke();
      g.fillText(it.def.fmt(v), L + pw + 6, y);
    }
    const order = R.towns.map((_t, i) => i).sort((a, b) => (a === this.focus ? 1 : 0) - (b === this.focus ? 1 : 0));
    for (const i of order) {
      const H = R.towns[i].history;
      const step = Math.max(1, Math.floor(H.length / pw));
      g.globalAlpha = this.focus < 0 || this.focus === i ? 1 : 0.28;
      g.strokeStyle = color(i);
      g.lineWidth = 2;
      g.lineJoin = 'round';
      g.beginPath();
      for (let k = 0; k < H.length; k += step) {
        const x = X(H[k].day);
        const y = Y(it.def.f(H[k]));
        if (k) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    if (it.hover < 0) return;
    const day = Math.max(0, Math.min(end, ((it.hover * w - L) / pw) * end));
    g.strokeStyle = '#5a6272';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(X(day), T);
    g.lineTo(X(day), T + ph);
    g.stroke();
    const rows: { i: number; v: number }[] = [];
    R.towns.forEach((t, i) => {
      const H = t.history;
      if (!H.length || H[0].day > day + 1 || (R.ruined[i] && H[H.length - 1].day < day - 2)) return;
      let a = 0;
      let b = H.length - 1;
      while (a < b) {
        const m = (a + b) >> 1;
        if (H[m].day < day) a = m + 1;
        else b = m;
      }
      rows.push({ i, v: it.def.f(H[a]) });
    });
    rows.sort((p, q) => q.v - p.v);
    this.tip.innerHTML = `<div class="tip-date">${esc(fmtDay(Math.round(day)))}</div>` + rows.map((r) => `<div><i style="background:${color(r.i)}"></i>${esc(R.towns[r.i].townName)} <b>${it.def.fmt(r.v)}</b></div>`).join('');
    this.tip.style.display = 'block';
    this.tip.style.left = `${Math.min(window.innerWidth - this.tip.offsetWidth - 8, mx + 14)}px`;
    this.tip.style.top = `${Math.min(window.innerHeight - this.tip.offsetHeight - 8, my + 14)}px`;
  }
}
