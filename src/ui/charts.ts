// Small-multiple line charts of the town's history. One measure and one axis per chart.
import type { Simulation } from '../sim/sim.ts';
import type { Sample } from '../sim/types.ts';
import { esc, fmtDay } from '../sim/text.ts';
import { SLOTS } from './render.ts';

interface Series {
  name: string;
  color: string;
  values: number[];
}
interface ChartDef {
  title: string;
  fmt: (v: number) => string;
  zero?: boolean; // keep zero on the axis
  series: (h: Sample[], sim: Simulation) => Series[];
}

const INK = '#e6e8ee';
const INK2 = '#9aa3b2';
const GRID = '#2a2f3a';
const SURFACE = '#171a21';
const pct = (v: number) => `${Math.round(v * 100)}%`;
const one = (name: string, f: (s: Sample) => number) => (h: Sample[]) => [{ name, color: SLOTS[0], values: h.map(f) }];
const rolling = (h: Sample[], f: (s: Sample) => number, n = 12) => {
  const out: number[] = [];
  let sum = 0;
  for (let i = 0; i < h.length; i++) {
    sum += f(h[i]);
    if (i >= n) sum -= f(h[i - n]);
    out.push(sum);
  }
  return out;
};

// Counts of buildings. Worlds saved before they were written down go without these charts. The few empty, unfinished and
// fallen ones have an axis of their own: beside fifty houses they would lie flat along the bottom.
type Count = 'houses' | 'empty' | 'sites' | 'ruins';
const counts = (list: [string, Count][]) => (h: Sample[]) => list.filter(([, k]) => h[h.length - 1]?.[k] !== undefined).map(([name, k], i) => ({ name, color: SLOTS[i], values: h.map((s) => s[k] ?? NaN) }));
const whole = (v: number) => (Number.isFinite(v) ? String(Math.round(v)) : '–');

const CHARTS: ChartDef[] = [
  { title: 'Population', fmt: (v) => String(Math.round(v)), series: one('People', (s) => s.pop) },
  { title: 'Houses', fmt: whole, zero: true, series: counts([['Houses', 'houses']]) },
  { title: 'Empty houses, building sites, ruins', fmt: whole, zero: true, series: counts([['Empty', 'empty'], ['Being built', 'sites'], ['In ruins', 'ruins']]) },
  {
    title: 'Births and deaths, per season',
    fmt: (v) => String(Math.round(v)),
    zero: true,
    series: (h) => [
      { name: 'Births', color: SLOTS[0], values: rolling(h, (s) => s.births) },
      { name: 'Deaths', color: SLOTS[1], values: rolling(h, (s) => s.deaths) },
    ],
  },
  { title: 'Average mood', fmt: pct, series: one('Mood', (s) => s.mood) },
  { title: 'Faith in the town, adults', fmt: pct, series: one('Faith', (s) => s.faith) },
  { title: 'Employment, working age', fmt: pct, series: one('Employed', (s) => s.employed) },
  { title: 'Average savings per adult', fmt: (v) => `${Math.round(v)}c`, zero: true, series: one('Savings', (s) => s.wealth) },
  { title: 'Inequality of savings (Gini)', fmt: (v) => v.toFixed(2), series: one('Gini', (s) => s.gini) },
  { title: 'Price of food', fmt: (v) => `${v.toFixed(2)}c`, series: one('Price', (s) => s.foodPrice) },
  { title: 'People ill', fmt: (v) => String(Math.round(v)), zero: true, series: one('Ill', (s) => s.sick) },
  { title: 'Friendships per person', fmt: (v) => v.toFixed(1), zero: true, series: one('Friendships', (s) => s.friendships) },
  {
    title: 'Introduced traits, share of population',
    fmt: pct,
    zero: true,
    series: (h, sim) => sim.traits.map((t) => ({ name: t.name, color: t.color, values: h.map((s) => s.traits[t.id] ?? 0) })),
  },
];

export class Charts {
  private root: HTMLElement;
  private tip: HTMLElement;
  private items: { def: ChartDef; el: HTMLElement; cv: HTMLCanvasElement; val: HTMLElement; legend: HTMLElement; hover: number }[] = [];
  private sim!: Simulation;

  constructor(root: HTMLElement, tip: HTMLElement) {
    this.root = root;
    this.tip = tip;
    for (const def of CHARTS) {
      const el = document.createElement('div');
      el.className = 'chart';
      el.innerHTML = `<div class="chart-head"><span class="chart-title">${esc(def.title)}</span><span class="chart-val"></span></div><div class="chart-legend"></div><canvas></canvas>`;
      root.appendChild(el);
      const item = {
        def,
        el,
        cv: el.querySelector('canvas')!,
        val: el.querySelector<HTMLElement>('.chart-val')!,
        legend: el.querySelector<HTMLElement>('.chart-legend')!,
        hover: -1,
      };
      item.cv.addEventListener('mousemove', (e) => {
        const r = item.cv.getBoundingClientRect();
        item.hover = (e.clientX - r.left) / r.width;
        this.drawOne(item, e.clientX, e.clientY);
      });
      item.cv.addEventListener('mouseleave', () => {
        item.hover = -1;
        this.tip.style.display = 'none';
        this.drawOne(item);
      });
      this.items.push(item);
    }
  }

  update(sim: Simulation) {
    this.sim = sim;
    for (const it of this.items) this.drawOne(it);
  }

  private drawOne(it: (typeof this.items)[number], mx = 0, my = 0) {
    const sim = this.sim;
    if (!sim) return;
    const h = sim.history;
    const series = it.def.series(h, sim);
    it.el.style.display = series.length ? '' : 'none';
    if (!series.length || !h.length) return;
    const cv = it.cv;
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth || 280;
    const ht = 78;
    if (cv.width !== Math.round(w * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(ht * dpr);
    }
    const g = cv.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, ht);
    const L = 2, R = 44, T = 8, B = 6;
    const pw = w - L - R;
    const ph = ht - T - B;
    let lo = Infinity, hi = -Infinity;
    for (const s of series) for (const v of s.values) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    if (it.def.zero) lo = Math.min(0, lo);
    if (hi - lo < 1e-6) hi = lo + (Math.abs(lo) > 1 ? Math.abs(lo) * 0.1 : 1);
    const pad = (hi - lo) * 0.08;
    hi += pad;
    if (!it.def.zero) lo -= pad;
    const n = h.length;
    const X = (i: number) => L + (n > 1 ? (i / (n - 1)) * pw : pw);
    const Y = (v: number) => T + ph - ((v - lo) / (hi - lo)) * ph;

    // recessive grid: top, bottom, tick labels on the right
    g.strokeStyle = GRID;
    g.lineWidth = 1;
    g.font = '10px system-ui, sans-serif';
    g.fillStyle = INK2;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    for (const v of [hi - pad, it.def.zero ? 0 : lo + pad]) {
      const y = Math.round(Y(v)) + 0.5;
      g.beginPath();
      g.moveTo(L, y);
      g.lineTo(L + pw, y);
      g.stroke();
      g.fillText(it.def.fmt(v), L + pw + 6, y);
    }
    const step = Math.max(1, Math.floor(n / pw));
    for (const s of series) {
      g.strokeStyle = s.color;
      g.lineWidth = 2;
      g.lineJoin = 'round';
      g.beginPath();
      for (let i = 0; i < n; i += step) {
        if (i === 0) g.moveTo(X(i), Y(s.values[i]));
        else g.lineTo(X(i), Y(s.values[i]));
      }
      g.lineTo(X(n - 1), Y(s.values[n - 1]));
      g.stroke();
      g.fillStyle = SURFACE;
      g.beginPath();
      g.arc(X(n - 1), Y(s.values[n - 1]), 5, 0, 6.3);
      g.fill();
      g.fillStyle = s.color;
      g.beginPath();
      g.arc(X(n - 1), Y(s.values[n - 1]), 3, 0, 6.3);
      g.fill();
    }
    it.val.textContent = series.length === 1 ? it.def.fmt(series[0].values[n - 1]) : '';
    const legend =
      series.length > 1
        ? series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)} ${it.def.fmt(s.values[n - 1])}</span>`).join('')
        : '';
    if (it.legend.innerHTML !== legend) it.legend.innerHTML = legend;

    if (it.hover >= 0) {
      const i = Math.max(0, Math.min(n - 1, Math.round(((it.hover * w - L) / pw) * (n - 1))));
      const x = Math.round(X(i)) + 0.5;
      g.strokeStyle = '#5a6272';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, T);
      g.lineTo(x, T + ph);
      g.stroke();
      for (const s of series) {
        g.fillStyle = SURFACE;
        g.beginPath();
        g.arc(x, Y(s.values[i]), 5, 0, 6.3);
        g.fill();
        g.fillStyle = s.color;
        g.beginPath();
        g.arc(x, Y(s.values[i]), 3, 0, 6.3);
        g.fill();
      }
      this.tip.innerHTML =
        `<div class="tip-date">${esc(fmtDay(h[i].day))}</div>` +
        series.map((s) => `<div><i style="background:${s.color}"></i>${esc(s.name)} <b>${it.def.fmt(s.values[i])}</b></div>`).join('');
      this.tip.style.display = 'block';
      const tw = this.tip.offsetWidth;
      this.tip.style.left = `${Math.min(window.innerWidth - tw - 8, mx + 14)}px`;
      this.tip.style.top = `${my + 14}px`;
    }
  }
}
export { INK };
