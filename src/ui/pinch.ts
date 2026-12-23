/** What a map does with two fingers. One finger stays with the map's own dragging and tapping. */
export interface Pinch {
  /** Zoom about a point on the map. True when the view was already as far in, or out, as it goes. */
  zoom(x: number, y: number, factor: number): boolean;
  pan(dx: number, dy: number): void;
  /** The fingers kept going well past the last zoom level. True when that led to another view. */
  through(x: number, y: number, inward: boolean): boolean;
  /** Whatever the first finger had begun was neither a drag nor a tap. */
  stop(): void;
}

const PAST = Math.log(1.5); // how much further the fingers must go before the view changes

/** Spread two fingers to zoom in, pinch to zoom out, move them together to pan. Add this before the map's own pointer listeners. */
export function pinch(el: HTMLElement, on: Pinch) {
  const at = new Map<number, { x: number; y: number }>();
  let active = false; // two fingers have been down, and not all have been lifted since
  let done = false; // this gesture has already changed the view
  let past = 0;
  const span = () => {
    const [a, b] = [...at.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    if (e.isPrimary) {
      // the first finger down: nothing else can still be on the screen
      at.clear();
      active = done = false;
    }
    at.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (at.size === 2) {
      active = true;
      past = 0;
      on.stop();
    }
    if (active) e.stopImmediatePropagation();
  });
  el.addEventListener('pointermove', (e) => {
    const p = at.get(e.pointerId);
    if (!p) return;
    if (active) e.stopImmediatePropagation();
    const was = at.size > 1 ? span() : null;
    const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
    p.x = e.clientX;
    p.y = e.clientY;
    if (!active || done) return;
    if (!was) return on.pan(dx, dy); // one finger left of the two
    const now = span();
    on.pan(now.x - was.x, now.y - was.y);
    const f = now.d / was.d;
    if (f === 1) return;
    const r = el.getBoundingClientRect();
    const [x, y] = [now.x - r.left, now.y - r.top];
    const l = Math.log(f);
    const back = past * l < 0 && Math.abs(l) < Math.abs(past); // fingers are unsteady: a step back takes off what it is worth
    past = on.zoom(x, y, f) || back ? past + l : 0;
    if (Math.abs(past) > PAST) {
      done = on.through(x, y, past > 0);
      past = 0;
    }
  });
  const lift = (e: PointerEvent) => {
    if (!at.delete(e.pointerId)) return;
    if (active) e.stopImmediatePropagation();
    else if (e.type === 'pointercancel') on.stop();
    if (!at.size) active = done = false;
  };
  el.addEventListener('pointerup', lift);
  el.addEventListener('pointercancel', lift);
}
