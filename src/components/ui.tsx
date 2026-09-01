import React, { useEffect, useRef, useState } from "react";

/* ================= ОБЩЕЕ ХРАНИЛИЩЕ ДЕМО (ресепшн + терминалы) ================= */

export interface DemoCard { uid: string; id: number; name: string; place: 0 | 1; blocked: boolean }
export interface DemoVisit {
  ts: number; date: string; tm: string; place: 0 | 1; per: number;
  kind: 0 | 1 | 2 | 3; gid: number; uid: string; name: string;
}
export interface StoreShape {
  cards: DemoCard[];
  visits: DemoVisit[];
  cnt: [number, number];
  schedule: [number, number][]; // минуты от полуночи: [ [510,690],[810,930],[1080,1200] ]
  adminPass: string;
  settings: Record<string, string>;
}

const KEY = "t32:store:v1";
export const PERIOD_NAMES = ["Завтрак", "Обед", "Ужин"];
export const PLACE_NAMES = ["Столовая", "Ресторан"];
export const KIND_NAMES = ["Вход", "Лазер / без карты", "Повторный проход", "Отказ"];

function seed(): StoreShape {
  return {
    cards: [
      { uid: "A3 1C 7F 02", id: 1, name: "IVANOV · №204", place: 0, blocked: false },
      { uid: "B7 44 D1 9C", id: 2, name: "PETROVA · №311", place: 1, blocked: false },
      { uid: "C9 08 AB 33", id: 3, name: "SIDOROV · №118", place: 0, blocked: false },
      { uid: "D2 5E 10 F8", id: 4, name: "KUZNETSOV · №405", place: 1, blocked: true },
    ],
    visits: [],
    cnt: [2, 2],
    schedule: [[510, 690], [810, 930], [1080, 1200]],
    adminPass: "t3232",
    settings: {},
  };
}

export function loadStore(): StoreShape {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return seed();
    const parsed = JSON.parse(raw) as StoreShape;
    if (!parsed || !Array.isArray(parsed.cards)) return seed();
    return { ...seed(), ...parsed };
  } catch {
    return seed();
  }
}
export function saveStore(s: StoreShape) {
  localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new Event("t32store"));
}
export function useStore(): [StoreShape, (fn: (s: StoreShape) => void) => void] {
  const [st, setSt] = useState<StoreShape>(loadStore);
  useEffect(() => {
    const h = () => setSt(loadStore());
    window.addEventListener("t32store", h);
    return () => window.removeEventListener("t32store", h);
  }, []);
  const update = (fn: (s: StoreShape) => void) => {
    const s = loadStore();
    fn(s);
    saveStore(s);
  };
  return [st, update];
}

/* ================= УТИЛИТЫ ВРЕМЕНИ ================= */

export const fmt2 = (n: number) => String(n).padStart(2, "0");
export function dateStr(d: Date) {
  return `${d.getFullYear()}-${fmt2(d.getMonth() + 1)}-${fmt2(d.getDate())}`;
}
export function timeStr(d: Date) {
  return `${fmt2(d.getHours())}:${fmt2(d.getMinutes())}:${fmt2(d.getSeconds())}`;
}
export function minsToStr(m: number) {
  return `${fmt2(Math.floor(m / 60))}:${fmt2(m % 60)}`;
}
export function useNow(ms = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
export function curPeriod(schedule: [number, number][], d: Date): number {
  const m = d.getHours() * 60 + d.getMinutes();
  for (let i = 0; i < schedule.length; i++)
    if (m >= schedule[i][0] && m < schedule[i][1]) return i;
  return -1;
}

/* ================= ЗВУК (WebAudio, по мотивам FIX 03) ================= */

let actx: AudioContext | null = null;
export function sfx(kind: "ok" | "deny" | "alarm" | "issue" | "tick") {
  try {
    actx = actx || new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const ctx = actx;
    if (ctx.state === "suspended") ctx.resume();
    const seq: [number, number, OscillatorType][] =
      kind === "ok" ? [[880, 0.11, "sine"], [0, 0.06, "sine"], [1318, 0.17, "sine"]]
      : kind === "deny" ? [[240, 0.16, "square"], [0, 0.07, "square"], [240, 0.16, "square"], [0, 0.07, "square"], [240, 0.16, "square"]]
      : kind === "alarm" ? [[640, 0.3, "sawtooth"], [0, 0.12, "sawtooth"], [640, 0.3, "sawtooth"], [0, 0.12, "sawtooth"], [480, 0.4, "sawtooth"]]
      : kind === "issue" ? [[988, 0.09, "sine"], [0, 0.05, "sine"], [988, 0.09, "sine"], [0, 0.05, "sine"], [1480, 0.14, "sine"]]
      : [[1200, 0.03, "sine"]];
    let t = ctx.currentTime + 0.01;
    for (const [f, dur, type] of seq) {
      if (f > 0) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(kind === "alarm" ? 0.12 : 0.09, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(ctx.destination);
        o.start(t); o.stop(t + dur + 0.02);
      }
      t += dur;
    }
  } catch { /* без звука */ }
}

/* ================= ВИЗУАЛЬНЫЕ КОМПОНЕНТЫ ================= */

export function Reveal({ children, delay = 0, className = "" }: {
  children: React.ReactNode; delay?: number; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }),
      { threshold: 0.08 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${on ? "on" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

export function Led({ color, on, blink, pulse, className = "" }: {
  color: string; on?: boolean; blink?: boolean; pulse?: boolean; className?: string;
}) {
  return (
    <span
      className={`led ${on ? "led-on" : ""} ${blink ? "led-blink" : ""} ${pulse ? "led-pulse" : ""} ${className}`}
      style={{ color }}
    />
  );
}

export function Lcd({ a, b, cursor = true }: { a: string; b: string; cursor?: boolean }) {
  const pad = (s: string) => (s + " ".repeat(16)).slice(0, 16);
  return (
    <div className="lcd" aria-label={`LCD: ${a} / ${b}`}>
      <div>{pad(a)}</div>
      <div>{pad(b)}{cursor && <span className="cursor" />}</div>
    </div>
  );
}

export function SectionHead({ num, title, sub }: { num: string; title: string; sub: string }) {
  return (
    <Reveal>
      <div className="flex items-end gap-4 mb-8 flex-wrap">
        <div className="font-disp text-[11px] tracking-[0.3em] text-amber border border-line2 rounded px-2.5 py-1.5 bg-panel">{num}</div>
        <div>
          <h2 className="font-disp text-2xl md:text-[28px] leading-tight text-ink">{title}</h2>
          <p className="text-mut text-sm mt-1.5 max-w-2xl">{sub}</p>
        </div>
      </div>
    </Reveal>
  );
}

export function download(name: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 400);
}

export function StatTile({ label, value, tone = "text-ink", hint }: {
  label: string; value: React.ReactNode; tone?: string; hint?: string;
}) {
  return (
    <div className="panel px-4 py-3.5 transition-transform duration-200 hover:-translate-y-0.5">
      <div className="font-code text-[10.5px] uppercase tracking-[0.12em] text-mut">{label}</div>
      <div className={`font-code text-[26px] leading-tight font-bold ${tone}`}>{value}</div>
      {hint && <div className="text-[11px] text-dim mt-0.5">{hint}</div>}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      className="flex items-center gap-2.5 group"
      aria-pressed={on}
    >
      <span className={`w-9 h-5 rounded-full border transition-colors relative flex-none ${on ? "bg-[#244732] border-[#2c6a4a]" : "bg-panel2 border-line2"}`}>
        <span className={`absolute top-[3px] w-[14px] h-[14px] rounded-full transition-all ${on ? "left-[18px] bg-sig" : "left-[3px] bg-dim"}`} />
      </span>
      <span className="text-[12.5px] text-mut group-hover:text-ink transition-colors">{label}</span>
    </button>
  );
}

export function Toast({ msg }: { msg: { text: string; err?: boolean } | null }) {
  if (!msg) return null;
  return (
    <div className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg border font-code text-[12.5px] logline ${
      msg.err ? "bg-[#351c1f] border-[#7a3a41] text-[#ff9d9d]" : "bg-[#173527] border-[#2c6a4a] text-[#7fe7b0]"
    }`}>
      {msg.text}
    </div>
  );
}
