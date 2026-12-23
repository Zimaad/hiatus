"use client";
import { useEffect, useRef } from "react";

/**
 * A page of literature drawn as ruled lines of text, with a hole in it.
 * The hole opens around the headline on load, and a smaller one follows the
 * pointer. Lines are clipped rather than faded, so the edge stays ragged, like
 * a paragraph someone cut out.
 */
const ROW = 15;

interface Dash { x: number; w: number; hot: boolean }
interface Row { y: number; ragged: number; delay: number; dashes: Dash[] }

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);

export default function GapField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    const body = host?.querySelector<HTMLElement>(".hero-body");
    const ctx = canvas?.getContext("2d");
    if (!canvas || !host || !body || !ctx) return;

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0, height = 0, frame = 0, visible = true;
    let rows: Row[] = [];
    let hole = { x: 0, y: 0, rx: 0, ry: 0 };
    const pointer = { x: 0, y: 0, tx: 0, ty: 0, r: 0, tr: 0 };
    const began = performance.now();

    const layout = () => {
      const ratio = Math.min(devicePixelRatio, 2);
      width = host.clientWidth;
      height = host.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      hole = {
        x: body.offsetLeft + body.offsetWidth / 2, y: body.offsetTop + body.offsetHeight / 2,
        rx: body.offsetWidth / 2, ry: body.offsetHeight / 2 - 22,
      };
      const random = seeded(7);
      rows = [];
      for (let y = 12; y < height; y += ROW) {
        const dashes: Dash[] = [];
        for (let x = -random() * 60; x < width;) {
          const w = 14 + random() * random() * 120;
          dashes.push({ x, w, hot: random() > 0.985 });
          x += w + 7;
        }
        rows.push({ y, ragged: random() * 34, delay: random() * 450, dashes });
      }
    };

    const span = (y: number, h: { x: number; y: number; rx: number; ry: number }, power: number) => {
      const t = Math.abs((y - h.y) / h.ry);
      return t >= 1 ? 0 : h.rx * Math.pow(1 - Math.pow(t, power), 1 / power);
    };

    const draw = (now: number) => {
      frame = 0;
      const time = still ? 1e6 : now - began;
      pointer.x += (pointer.tx - pointer.x) * 0.14;
      pointer.y += (pointer.ty - pointer.y) * 0.14;
      pointer.r += (pointer.tr - pointer.r) * 0.1;
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1.5;
      const open = ease((time - 550) / 1300);
      const cold = new Path2D(), hot = new Path2D();
      for (const row of rows) {
        const edge = width * ease((time - row.delay) / 900);
        const main = span(row.y, hole, 7) * open;
        const small = pointer.r > 2 ? span(row.y, { ...pointer, rx: pointer.r, ry: pointer.r }, 2) : 0;
        const cuts = [[hole.x - main - (main ? row.ragged : 0), hole.x + main + (main ? 34 - row.ragged : 0)], [pointer.x - small, pointer.x + small]];
        for (const dash of row.dashes) {
          let parts = [[dash.x, Math.min(dash.x + dash.w, edge)]];
          for (const [from, to] of cuts) {
            if (to - from < 1) continue;
            parts = parts.flatMap(([a, b]) => (b <= from || a >= to ? [[a, b]] : [[a, from], [to, b]]));
          }
          for (const [a, b] of parts) {
            if (b - a < 2) continue;
            const path = dash.hot ? hot : cold;
            path.moveTo(a, row.y);
            path.lineTo(b, row.y);
          }
        }
      }
      ctx.strokeStyle = "rgba(33, 20, 23, 0.3)";
      ctx.stroke(cold);
      ctx.strokeStyle = "#7c2a33";
      ctx.stroke(hot);
      const moving = Math.abs(pointer.tx - pointer.x) + Math.abs(pointer.ty - pointer.y) + Math.abs(pointer.tr - pointer.r) > 0.5;
      if (!still && (time < 2200 || moving)) schedule();
    };
    const schedule = () => {
      if (!frame && visible) frame = requestAnimationFrame(draw);
    };

    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = canvas.getBoundingClientRect();
      pointer.tx = event.clientX - box.left;
      pointer.ty = event.clientY - box.top;
      if (pointer.r < 2) Object.assign(pointer, { x: pointer.tx, y: pointer.ty });
      pointer.tr = 84;
      schedule();
    };
    const leave = () => {
      pointer.tr = 0;
      schedule();
    };

    const resize = new ResizeObserver(() => {
      layout();
      schedule();
    });
    resize.observe(host);
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    });
    watch.observe(host);
    if (!still) {
      host.addEventListener("pointermove", move);
      host.addEventListener("pointerleave", leave);
    }
    return () => {
      resize.disconnect();
      watch.disconnect();
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" />;
}
