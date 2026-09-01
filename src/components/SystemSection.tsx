import { useMemo, useRef, useState } from "react";
import {
  useStore, useNow, dateStr, timeStr, fmt2, minsToStr, curPeriod, sfx,
  Lcd, Led, Reveal, SectionHead, StatTile, PLACE_NAMES, PERIOD_NAMES, KIND_NAMES,
} from "./ui";

type Term = 0 | 1;

interface LogLine { t: string; msg: string; tone: "ok" | "bad" | "warn" | "info" }

const TERM_NAME = ["СТОЛОВАЯ", "РЕСТОРАН"];
const TERM_SUB = ["ROLE 1 · валидатор", "ROLE 2 · валидатор"];

export default function SystemSection() {
  const [store, update] = useStore();
  const now = useNow(350);
  const [selUid, setSelUid] = useState(store.cards[0]?.uid ?? "");
  const [deadlines, setDeadlines] = useState<Record<string, number>>({});
  const [windows, setWindows] = useState<Record<number, number>>({ 0: 0, 1: 0 });
  const [tripFlash, setTripFlash] = useState<Record<number, number>>({ 0: 0, 1: 0 });
  const [overlays, setOverlays] = useState<Record<number, { a: string; b: string; until: number }>>({
    0: { a: "", b: "", until: 0 }, 1: { a: "", b: "", until: 0 },
  });
  const [log, setLog] = useState<LogLine[]>([
    { t: timeStr(new Date()), msg: "Терминалы Т-32 v1.7.4 на связи · ESP-NOW синхронизация активна", tone: "info" },
  ]);
  const logRef = useRef<HTMLDivElement>(null);
  const [issueName, setIssueName] = useState("");
  const [issuePlace, setIssuePlace] = useState<0 | 1>(0);

  const ts = Date.now();
  const lit = (key: string) => (deadlines[key] || 0) > ts;
  const armOf = (t: Term) => (windows[t] || 0) <= ts;
  const winLeft = (t: Term) => Math.max(0, Math.ceil(((windows[t] || 0) - ts) / 1000));

  const pushLog = (msg: string, tone: LogLine["tone"] = "info") => {
    setLog((l) => [{ t: timeStr(new Date()), msg, tone, }, ...l].slice(0, 40));
  };
  const setLamp = (t: Term, color: string, ms: number) =>
    setDeadlines((d) => ({ ...d, [`${t}-${color}`]: Date.now() + ms }));
  const lcdMsg = (t: Term, a: string, b: string, ms: number) =>
    setOverlays((o) => ({ ...o, [t]: { a, b, until: Date.now() + ms } }));

  const schedule = store.schedule;
  const p = curPeriod(schedule, now);
  const today = dateStr(now);

  const counts = useMemo(() => {
    let din = 0, rest = 0, laser = 0, rep = 0;
    for (const v of store.visits) {
      if (v.date !== today) continue;
      if (v.kind === 0 && v.place === 0) din++;
      if (v.kind === 0 && v.place === 1) rest++;
      if (v.kind === 1) laser++;
      if (v.kind === 2) rep++;
    }
    return { din, rest, laser, rep };
  }, [store.visits, today]);

  function scan(t: Term) {
    const card = store.cards.find((c) => c.uid === selUid);
    const place: 0 | 1 = t;
    const d = new Date();
    const per = curPeriod(schedule, d);
    const base = { ts: Math.floor(d.getTime() / 1000), date: dateStr(d), tm: timeStr(d), place, per };
    if (!card) {
      setLamp(t, "red", 4000); sfx("deny");
      lcdMsg(t, "CARD NOT FOUND", "GET AT RECEPTION", 4000);
      update((s) => s.visits.push({ ...base, kind: 3, gid: 0, uid: "?? ?? ?? ??", name: "Неизвестная" }));
      pushLog(`${TERM_NAME[t]}: ОТКАЗ — карта не найдена в базе`, "bad");
      return;
    }
    if (card.blocked) {
      setLamp(t, "red", 4000); sfx("deny");
      lcdMsg(t, "CARD BLOCKED", "SEE RECEPTION", 4000);
      update((s) => s.visits.push({ ...base, kind: 3, gid: card.id, uid: card.uid, name: card.name }));
      pushLog(`${TERM_NAME[t]}: ОТКАЗ — карта #${card.id} заблокирована`, "bad");
      return;
    }
    if (card.place !== place) {
      setLamp(t, "red", 4000); sfx("deny");
      lcdMsg(t, "WRONG PLACE", card.place === 0 ? "CARD: CANTEEN" : "CARD: RESTAUR", 4000);
      update((s) => s.visits.push({ ...base, kind: 3, gid: card.id, uid: card.uid, name: card.name }));
      pushLog(`${TERM_NAME[t]}: ОТКАЗ — карта #${card.id} выдана в «${PLACE_NAMES[card.place]}»`, "bad");
      return;
    }
    if (per < 0) {
      setLamp(t, "red", 4000); sfx("deny");
      lcdMsg(t, "OFF SCHEDULE", "SEE HOURS", 4000);
      update((s) => s.visits.push({ ...base, kind: 3, gid: card.id, uid: card.uid, name: card.name }));
      pushLog(`${TERM_NAME[t]}: ОТКАЗ — вне расписания (сейчас перерыв)`, "bad");
      return;
    }
    const again = store.visits.some((v) => v.kind === 0 && v.gid === card.id && v.per === per && v.date === today);
    if (again) {
      setLamp(t, "red", 4000); sfx("deny");
      lcdMsg(t, "ALREADY VISITED", "1 PLACE / PERIOD", 4000);
      update((s) => s.visits.push({ ...base, kind: 2, gid: card.id, uid: card.uid, name: card.name }));
      pushLog(`${TERM_NAME[t]}: ПОВТОРНЫЙ ПРОХОД — гость #${card.id} уже был в «${PERIOD_NAMES[per]}»`, "bad");
      return;
    }
    /* единственный зелёный исход — после всех проверок (FIX 07) */
    setLamp(t, "green", 5000);
    setWindows((w) => ({ ...w, [t]: Date.now() + 20000 }));
    sfx("ok");
    lcdMsg(t, "ACCESS GRANTED", card.name.toUpperCase().slice(0, 16), 4000);
    update((s) => s.visits.push({ ...base, kind: 0, gid: card.id, uid: card.uid, name: card.name }));
    pushLog(`${TERM_NAME[t]}: ВХОД — гость #${card.id} ${card.name} · «${PERIOD_NAMES[per]}» · лазер OFF 20 с`, "ok");
  }

  function trip(t: Term) {
    if (!armOf(t)) {
      pushLog(`${TERM_NAME[t]}: гость прошёл в окно прохода (лазер был погашен) — ОК`, "ok");
      return;
    }
    const d = new Date();
    setLamp(t, "orange", 5000);
    setTripFlash((f) => ({ ...f, [t]: Date.now() + 2200 }));
    sfx("alarm");
    lcdMsg(t, "ALARM", "NO CARD / LASER", 4500);
    update((s) => s.visits.push({
      ts: Math.floor(d.getTime() / 1000), date: dateStr(d), tm: timeStr(d),
      place: t, per: curPeriod(schedule, d), kind: 1, gid: 0, uid: "—", name: "Без карты",
    }));
    pushLog(`${TERM_NAME[t]}: ТРЕВОГА — пересечение лазерного луча без валидации`, "warn");
  }

  function issue() {
    const name = issueName.trim() || `ГОСТЬ · ${fmt2(now.getHours())}${fmt2(now.getMinutes())}`;
    const uid = [0, 0, 0, 0].map(() => "0123456789ABCDEF"[Math.floor(Math.random() * 16)]).join(" ").replace(/^(..)(..)(..)(..)$/, "$1 $2 $3 $4");
    update((s) => {
      const id = 2 * s.cnt[issuePlace] + (issuePlace === 0 ? 1 : 2); /* FIX 12 */
      s.cnt[issuePlace] += 1;
      s.cards.push({ uid, id, name: name.toUpperCase(), place: issuePlace, blocked: false });
      pushLog(`РЕСЕПШН: выдана карта #${id} → «${PLACE_NAMES[issuePlace]}» · ${name.toUpperCase()} · UID ${uid}`, "ok");
    });
    sfx("issue");
    setIssueName("");
  }

  const beamCls = (t: Term) =>
    !armOf(t) ? "beam-line beam-off" : tripFlash[t] > ts ? "beam-line beam-tripped" : "beam-line";

  function TerminalCard({ t }: { t: Term }) {
    const ov = overlays[t];
    const a = ov.until > ts && ov.a ? ov.a : `T32 ${t === 0 ? "CANTEEN" : "RESTAURANT"}`;
    const b = ov.until > ts && ov.b ? ov.b : `${timeStr(now)} ${p >= 0 ? PERIOD_NAMES[p].toUpperCase().slice(0, 6) : "OFF-SCH"}`;
    const armed = armOf(t);
    const Lamp = ({ c, on, label, blink }: { c: string; on: boolean; label: string; blink?: boolean }) => (
      <div className="flex flex-col items-center gap-1.5">
        <div className={`lamp ${on ? `on-${c}` : ""} ${on && blink ? "blinking" : ""}`}>
          <div className="core" />
        </div>
        <span className="font-code text-[9.5px] uppercase tracking-wider text-dim">{label}</span>
      </div>
    );
    return (
      <div className="panel p-5 flex flex-col gap-4 transition-shadow duration-300 hover:shadow-[0_0_50px_-20px_rgba(255,180,84,0.25)]">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-disp text-[15px] text-ink tracking-wide">{TERM_NAME[t]}</div>
            <div className="font-code text-[10.5px] text-dim mt-0.5">{TERM_SUB[t]} · t32.local</div>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-code text-[10px] text-mut">PWR</span><Led color="#43de8b" on />
            <span className="font-code text-[10px] text-mut">NET</span><Led color="#4da6ff" on blink />
          </div>
        </div>

        <Lcd a={a} b={b} />

        <div className="flex items-start justify-around py-1">
          <Lamp c="green" on={lit(`${t}-green`)} label="вход" />
          <Lamp c="red" on={lit(`${t}-red`)} label="запрет" />
          <Lamp c="orange" on={lit(`${t}-orange`)} label="лазер" />
          <Lamp c="blue" on={armed} blink label="охрана" />
        </div>

        <div className="border border-line rounded-lg p-3 bg-panel2">
          <div className="flex items-center justify-between font-code text-[10px] uppercase tracking-widest text-dim mb-2">
            <span>Лазерный контроль</span>
            <span className={armed ? "text-alarm" : "text-cool"}>
              {armed ? (tripFlash[t] > ts ? "ТРЕВОГА" : "НА ОХРАНЕ") : `ОКНО ПРОХОДА ${winLeft(t)} с`}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <div className={`w-3 h-3 rounded-sm flex-none ${armed ? "bg-alarm shadow-[0_0_10px_rgba(255,93,93,0.8)]" : "bg-[#3a4c66]"}`} />
            <div className={beamCls(t)} />
            <div className={`w-3 h-3 rounded-sm flex-none ${armed ? "bg-warn shadow-[0_0_10px_rgba(255,159,67,0.8)]" : "bg-[#3a4c66]"}`} />
          </div>
          <div className="flex gap-2 mt-3">
            <button className="btn btn-sm flex-1" onClick={() => scan(t)}>Поднести карту</button>
            <button className="btn btn-sm btn-danger flex-1" onClick={() => trip(t)}>Прервать луч</button>
          </div>
        </div>
      </div>
    );
  }

  const toneCls: Record<LogLine["tone"], string> = {
    ok: "text-sig", bad: "text-alarm", warn: "text-warn", info: "text-cool",
  };

  return (
    <section id="system" className="scroll-mt-24">
      <SectionHead num="01" title="Живая система — как это работает у входа"
        sub="Интерактивная модель двух валидаторов (столовая / ресторан) с той же логикой, что и в прошивке: одно посещение на период, окно прохода 20 секунд, лазерная охрана с синей мигающей лампой." />

      <Reveal>
        <div className="panel p-4 mb-5 flex flex-wrap items-center gap-3">
          <div className="font-code text-[11px] uppercase tracking-[0.14em] text-amber">Ресепшн · ROLE 0</div>
          <input
            className="inp !w-52" placeholder="Фамилия / № брони"
            value={issueName} onChange={(e) => setIssueName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && issue()}
          />
          <select className="inp !w-56" value={issuePlace} onChange={(e) => setIssuePlace(Number(e.target.value) as 0 | 1)}>
            <option value={0}>Столовая — нечётные ID (1, 3, 5…)</option>
            <option value={1}>Ресторан — чётные ID (2, 4, 6…)</option>
          </select>
          <button className="btn btn-amber btn-sm" onClick={issue}>Выдать карту</button>
          <span className="font-code text-[11px] text-dim">ID = 2n+1 / 2n+2 — пересечения исключены (FIX 12)</span>
          <div className="ml-auto flex items-center gap-3 font-code text-[11.5px] text-mut">
            <span className={p >= 0 ? "text-sig" : "text-warn"}>
              {p >= 0 ? `${PERIOD_NAMES[p]} · до ${minsToStr(schedule[p][1])}` : "ВНЕ РАСПИСАНИЯ"}
            </span>
            <span className="text-ink">{timeStr(now)}</span>
          </div>
        </div>
      </Reveal>

      <div className="grid md:grid-cols-2 gap-5 mb-5">
        <Reveal delay={60}><TerminalCard t={0} /></Reveal>
        <Reveal delay={140}><TerminalCard t={1} /></Reveal>
      </div>

      <Reveal>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
          <StatTile label="Гость в демо-базе" value={selUid ? `#${store.cards.find((c) => c.uid === selUid)?.id ?? "—"}` : "—"} tone="text-amber" hint={store.cards.find((c) => c.uid === selUid)?.name ?? "выберите карту"} />
          <StatTile label="Столовая сегодня" value={counts.din} tone="text-sig" />
          <StatTile label="Ресторан сегодня" value={counts.rest} tone="text-sig" />
          <StatTile label="Без карты (лазер)" value={counts.laser} tone="text-warn" />
          <StatTile label="Повторный проход" value={counts.rep} tone="text-alarm" />
        </div>
      </Reveal>

      <Reveal>
        <div className="panel p-5">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <div className="font-code text-[11px] uppercase tracking-[0.14em] text-mut">Пульт проверки · выберите гостевую карту</div>
            <div className="flex items-center gap-2 text-[11.5px] font-code text-dim">
              <Led color="#39d0c4" on pulse /> ESP-NOW: события синхронизируются между терминалами
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mb-4">
            {store.cards.map((c) => (
              <button
                key={c.uid}
                onClick={() => { setSelUid(c.uid); sfx("tick"); }}
                className={`chip !py-2 !px-3 cursor-pointer transition-all ${selUid === c.uid ? "!border-amber !text-amber shadow-[0_0_16px_-6px_rgba(255,180,84,0.7)]" : "hover:!border-[#3a5273]"}`}
              >
                <span className={`inline-block w-8 h-5 rounded-[3px] border ${c.place === 0 ? "bg-[#173527] border-[#2c6a4a]" : "bg-[#3d2c12] border-[#8a6428]"}`} />
                #{c.id} {c.name}{c.blocked ? " · БЛОК" : ""}
              </button>
            ))}
            {store.cards.length === 0 && <span className="text-dim text-sm">Нет карт — выдайте на ресепшн выше.</span>}
          </div>

          <div ref={logRef} className="bg-[#0a0f16] border border-line rounded-lg p-3.5 h-44 overflow-y-auto font-code text-[12px] leading-relaxed">
            {log.map((l, i) => (
              <div key={i} className="logline">
                <span className="text-dim">[{l.t}]</span> <span className={toneCls[l.tone]}>{KIND_TAG[l.tone]}</span> {l.msg}
              </div>
            ))}
          </div>
          <div className="mt-3 text-[11.5px] text-dim">
            События: <span className="text-sig">ВХОД</span> · <span className="text-warn">ЛАЗЕР</span> · <span className="text-alarm">ПОВТОР/ОТКАЗ</span> — полная статистика и отчёты в админ-панели (раздел 02).
          </div>
        </div>
      </Reveal>
    </section>
  );
}

const KIND_TAG: Record<LogLine["tone"], string> = {
  ok: "OK  ", bad: "FAIL", warn: "ALRM", info: "SYS ",
};
