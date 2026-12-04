import { useRef, useState, type MouseEvent, type PointerEvent } from 'react';

/** Movement (px) below which a press counts as a tap, not a drag. */
const TAP_SLOP = 8;
/** Slots are treated as this much bigger (px) on every side, so near misses still land. */
const SLOT_PADDING = 24;

interface ActiveDrag {
  tileId: string;
  pointerId: number;
  el: HTMLElement;
  startX: number;
  startY: number;
  x: number;
  y: number;
  dragging: boolean;
  slots: { id: string; rect: DOMRect }[];
  over: string | null;
  raf: number;
}

export interface DragOptions {
  onDragStart?: (tileId: string) => void;
  /** Return true if the tile was accepted into the slot; otherwise it glides back. */
  onDrop: (tileId: string, slotId: string | null) => boolean;
}

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function slotUnder(a: ActiveDrag): string | null {
  let best: string | null = null;
  let bestDist = Infinity;
  for (const { id, rect } of a.slots) {
    const inside =
      a.x >= rect.left - SLOT_PADDING &&
      a.x <= rect.right + SLOT_PADDING &&
      a.y >= rect.top - SLOT_PADDING &&
      a.y <= rect.bottom + SLOT_PADDING;
    if (!inside) continue;
    const d = Math.hypot(a.x - (rect.left + rect.width / 2), a.y - (rect.top + rect.height / 2));
    if (d < bestDist) {
      bestDist = d;
      best = id;
    }
  }
  return best;
}

function glideBack(el: HTMLElement): void {
  if (reducedMotion() || !el.style.transform) {
    el.style.transform = '';
    return;
  }
  el.style.transition = 'transform 220ms ease-out';
  requestAnimationFrame(() => {
    el.style.transform = '';
  });
  const done = () => {
    el.style.transition = '';
    el.removeEventListener('transitionend', done);
  };
  el.addEventListener('transitionend', done);
  window.setTimeout(done, 400);
}

/**
 * Pointer Events drag for word tiles: one code path for mouse, touch, pen and
 * interactive whiteboards. Taps fall through to the tile's normal click handler
 * (which also gives keyboard and switch access).
 */
export function useDrag(options: DragOptions) {
  const optsRef = useRef(options);
  optsRef.current = options;
  const active = useRef<ActiveDrag | null>(null);
  /** The click that some browsers fire after a drag ends is not a tap: ignore it on that tile only. */
  const suppressClick = useRef<{ el: HTMLElement; until: number } | null>(null);
  const [overSlot, setOverSlot] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  function finish(a: ActiveDrag, drop: boolean): void {
    cancelAnimationFrame(a.raf);
    active.current = null;
    if (a.el.hasPointerCapture?.(a.pointerId)) a.el.releasePointerCapture(a.pointerId);
    if (!a.dragging) return; // a tap: the click handler deals with it
    suppressClick.current = { el: a.el, until: performance.now() + 1000 };
    a.el.classList.remove('is-dragging');
    setOverSlot(null);
    setDraggingId(null);
    const accepted = drop ? optsRef.current.onDrop(a.tileId, slotUnder(a)) : false;
    if (accepted) a.el.style.transform = '';
    else glideBack(a.el);
  }

  function bind(tileId: string) {
    return {
      onPointerDown(e: PointerEvent<HTMLElement>) {
        if (active.current) return; // ignore extra fingers (e.g. several children at a whiteboard)
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        suppressClick.current = null; // a new press: any click from now on is real
        const el = e.currentTarget;
        el.setPointerCapture(e.pointerId);
        active.current = {
          tileId,
          pointerId: e.pointerId,
          el,
          startX: e.clientX,
          startY: e.clientY,
          x: e.clientX,
          y: e.clientY,
          dragging: false,
          slots: [],
          over: null,
          raf: 0,
        };
      },
      onPointerMove(e: PointerEvent<HTMLElement>) {
        const a = active.current;
        if (!a || e.pointerId !== a.pointerId) return;
        a.x = e.clientX;
        a.y = e.clientY;
        if (!a.dragging) {
          if (Math.hypot(a.x - a.startX, a.y - a.startY) < TAP_SLOP) return;
          a.dragging = true;
          a.slots = Array.from(document.querySelectorAll<HTMLElement>('[data-slot-id]')).map((s) => ({
            id: s.dataset.slotId!,
            rect: s.getBoundingClientRect(),
          }));
          a.el.style.transition = '';
          a.el.classList.add('is-dragging');
          setDraggingId(a.tileId);
          optsRef.current.onDragStart?.(a.tileId);
        }
        cancelAnimationFrame(a.raf);
        a.raf = requestAnimationFrame(() => {
          a.el.style.transform = `translate(${a.x - a.startX}px, ${a.y - a.startY}px) scale(1.08)`;
        });
        const over = slotUnder(a);
        if (over !== a.over) {
          a.over = over;
          setOverSlot(over);
        }
      },
      onPointerUp(e: PointerEvent<HTMLElement>) {
        const a = active.current;
        if (a && e.pointerId === a.pointerId) finish(a, true);
      },
      onPointerCancel(e: PointerEvent<HTMLElement>) {
        const a = active.current;
        if (a && e.pointerId === a.pointerId) finish(a, false);
      },
      onClickCapture(e: MouseEvent<HTMLElement>) {
        const s = suppressClick.current;
        if (s && s.el === e.currentTarget && performance.now() < s.until) {
          suppressClick.current = null;
          e.preventDefault();
          e.stopPropagation();
        }
      },
    };
  }

  return { bind, overSlot, draggingId };
}
