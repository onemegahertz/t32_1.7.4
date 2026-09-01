import { useMemo, useState } from "react";
import {
  useStore, useNow, dateStr, timeStr, fmt2, minsToStr, curPeriod, sfx,
  Led, Reveal, SectionHead, StatTile, Toggle, Toast, download,
  PLACE_NAMES, PERIOD_NAMES, KIND_NAMES,
} from "./ui";

const TABS = [
  ["dash", "Обзор"], ["cards", "Карты"], ["sched", "Расписание"], ["rep", "Отчёты"],
  ["net", "Сеть"], ["ntf", "Уведомления"], ["sys", "Система"],
] as const;

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <label className="lbl">{label}</label>
      {children}
      {hint && <div className="text-[11px] text-dim mt-1">{hint}</div>}
    </div>
  );
}

export default function AdminSection() {
  const [store, update] = useStore();
  const now = useNow(500);
  const [authed, setAuthed] = useState(() => sessionStorage.getItem("t32:auth") === "1");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState(false);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("dash");
  const [toast, setToast] = useState<{ text: string; err?: boolean } | null>(null);
  const say = (text: string, e = false) => { setToast({ text, err: e }); setTimeout(() => setToast(null), 3200); };

  /* ---------- формы ---------- */
  const [cName, setCName] = useState("");
  const [cPlace, setCPlace] = useState<0 | 1>(0);
  const [sched, setSched] = useState(store.schedule.map((x) => [...x]) as [number, number][]);
  const [rFrom, setRFrom] = useState(dateStr(new Date()));
  const [rTo, setRTo] = useState(dateStr(new Date()));
  const [rFmt, setRFmt] = useState("csv");
  const [netMode, setNetMode] = useState(store.settings.netMode ?? "wifi");
  const [dhcp, setDhcp] = useState((store.settings.dhcp ?? "1") === "1");

  const today = dateStr(now);
  const p = curPeriod(store.schedule, now);

  const cnt = useMemo(() => {
    const c = { din: 0, rest: 0, laser: 0, rep: 0, deny: 0 };
    for (const v of store.visits) {
      if (v.date !== today) continue;
      if (v.kind === 0 && v.place === 0) c.din++;
      if (v.kind === 0 && v.place === 1) c.rest++;
      if (v.kind === 1) c.laser++;
      if (v.kind === 2) c.rep++;
      if (v.kind === 3) c.deny++;
    }
    return c;
  }, [store.visits, today]);

  const reportRows = useMemo(
    () => store.visits.filter((v) => v.date >= rFrom && v.date <= rTo),
    [store.visits, rFrom, rTo]
  );

  function doLogin() {
    if (pass === store.adminPass) {
      sessionStorage.setItem("t32:auth", "1");
      setAuthed(true); sfx("ok");
    } else { setErr(true); sfx("deny"); setTimeout(() => setErr(false), 700); }
  }

  function issue() {
    const name = cName.trim() || `ГОСТЬ · ${fmt2(now.getHours())}${fmt2(now.getMinutes())}`;
    const uid = Array.from({ length: 4 }, () => "0123456789ABCDEF"[Math.floor(Math.random() * 16)] + "0123456789ABCDEF"[Math.floor(Math.random() * 16)]).join(" ");
    let newId = 0;
    update((s) => {
      newId = 2 * s.cnt[cPlace] + (cPlace === 0 ? 1 : 2); /* FIX 12 */
      s.cnt[cPlace] += 1;
      s.cards.push({ uid, id: newId, name: name.toUpperCase(), place: cPlace, blocked: false });
    });
    sfx("issue");
    setCName("");
    say(`Карта #${newId} выдана → «${PLACE_NAMES[cPlace]}» · UID ${uid} (запись в блок 4)`);
  }

  function saveSched() {
    for (const [a, b] of sched) if (b <= a) { say("Конец периода должен быть позже начала", true); return; }
    update((s) => { s.schedule = sched.map((x) => [...x]) as [number, number][]; });
    sfx("ok"); say("Расписание сохранено — действует и на демо-терминалах");
  }

  function buildReport(kind: string): string {
    const rows = reportRows;
    const sum = (pl: number, k: number) => rows.filter((v) => v.place === pl && v.kind === k).length;
    const sumK = (k: number) => rows.filter((v) => v.kind === k).length;
    if (kind === "csv") {
      let s = "\uFEFFДата;Время;Место;Номер гостя;Имя;UID;Событие\r\n";
      for (const v of rows)
        s += `${v.date};${v.tm};${PLACE_NAMES[v.place]};${v.gid};${v.name};${v.uid};${KIND_NAMES[v.kind]}\r\n`;
      return s;
    }
    if (kind === "txt") {
      let s = `T-32 v1.7.4 — ОТЧЁТ ПО ПОСЕЩЕНИЯМ  ${rFrom} .. ${rTo}\r\n${"=".repeat(64)}\r\n`;
      for (const v of rows)
        s += `${v.date}  ${v.tm}  ${PLACE_NAMES[v.place].padEnd(10)}  #${String(v.gid).padEnd(4)}  ${v.name.padEnd(20)}  ${KIND_NAMES[v.kind]}\r\n`;
      s += `${"-".repeat(64)}\r\nВходов: столовая ${sum(0, 0)}, ресторан ${sum(1, 0)} · лазер ${sumK(1)} · повторных ${sumK(2)}\r\n`;
      return s;
    }
    let h = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>T-32 отчёт ${rFrom}—${rTo}</title>
<style>body{font:14px Arial,sans-serif;margin:24px;color:#1a2330}table{border-collapse:collapse;width:100%}
th,td{border:1px solid #b8c4d2;padding:6px 9px;font-size:13px}th{background:#eef3f9}</style></head><body>
<h2>T-32 v1.7.4 — отчёт ${rFrom} … ${rTo}</h2>
<p>Входов: столовая <b>${sum(0, 0)}</b>, ресторан <b>${sum(1, 0)}</b> · лазер <b>${sumK(1)}</b> · повторных <b>${sumK(2)}</b></p>
<table><tr><th>Дата</th><th>Время</th><th>Место</th><th>N гостя</th><th>Имя</th><th>UID</th><th>Событие</th></tr>`;
    for (const v of rows)
      h += `<tr><td>${v.date}</td><td>${v.tm}</td><td>${PLACE_NAMES[v.place]}</td><td>${v.gid}</td><td>${v.name}</td><td>${v.uid}</td><td>${KIND_NAMES[v.kind]}</td></tr>`;
    return h + "</table></body></html>";
  }

  function dlReport() {
    if (!reportRows.length) { say("За выбранный период событий нет", true); return; }
    const ext = rFmt === "html" ? "html" : rFmt === "txt" ? "txt" : "csv";
    const mime = rFmt === "csv" ? "text/csv;charset=utf-8" : rFmt === "html" ? "text/html;charset=utf-8" : "text/plain;charset=utf-8";
    download(`T32_${rFrom}_${rTo}.${ext}`, buildReport(rFmt), mime);
    sfx("ok"); say(`Отчёт (${ext.toUpperCase()}) скачан · строк: ${reportRows.length}`);
  }

  const setS = (k: string, v: string) => update((s) => { s.settings[k] = v; });
  const S = (k: string, d = "") => store.settings[k] ?? d;

  if (!authed) {
    return (
      <section id="admin" className="scroll-mt-24">
        <SectionHead num="02" title="Админ-панель · веб-интерфейс t32.local"
          sub="Точная модель панели, которая вшита в прошивку: вход только для администратора по паролю (по умолчанию t3232, меняется во вкладке «Сеть»)." />
        <Reveal>
          <div className={`max-w-md mx-auto panel p-7 ${err ? "shake" : ""}`}>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-lg border border-line2 bg-panel2 flex items-center justify-center">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffb454" strokeWidth="2"><rect x="4" y="10" width="16" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
              </div>
              <div>
                <div className="font-disp text-[15px]">Вход для администратора</div>
                <div className="font-code text-[11px] text-dim">http://t32.local · T-32 v1.7.4</div>
              </div>
            </div>
            <Field label="Пароль администратора">
              <input className="inp" type="password" value={pass} autoFocus
                autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                placeholder="по умолчанию: t3232"
                onChange={(e) => setPass(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && doLogin()} />
            </Field>
            {err && <div className="text-alarm font-code text-[12px] mt-2.5">Неверный пароль</div>}
            <button className="btn btn-amber w-full mt-4" onClick={doLogin}>ВОЙТИ В ПАНЕЛЬ</button>
            <div className="mt-4 text-[11.5px] text-dim leading-relaxed">
              Демо-модель: данные хранятся в браузере и общие с разделом 01. Отчёты, расписание и база карт полностью рабочие.
            </div>
          </div>
        </Reveal>
      </section>
    );
  }

  return (
    <section id="admin" className="scroll-mt-24">
      <Toast msg={toast} />
      <SectionHead num="02" title="Админ-панель · веб-интерфейс t32.local"
        sub="Всё на одном экране: выдача карт, контроль проходов, нарушения, расписание, сеть и уведомления. Данные демо-модели общие с разделом 01." />

      <Reveal>
        <div className="panel overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-3 border-b border-line bg-panel2 flex-wrap">
            <span className="font-disp text-[14px] text-amber">T-32</span>
            <span className="chip">v1.7.4</span>
            <span className="chip !text-sig !border-[#2c6a4a]">● Ресепшн · админ</span>
            <span className="chip">{netMode === "eth" ? "Ethernet" : "WiFi"} · 192.168.1.77</span>
            <span className="chip">{today} {timeStr(now)}</span>
            <span className="ml-auto" />
            <button className="btn btn-sm" onClick={() => { sessionStorage.removeItem("t32:auth"); setAuthed(false); }}>ВЫХОД</button>
          </div>
          <div className="flex gap-1.5 px-4 py-2.5 border-b border-line bg-panel2 flex-wrap">
            {TABS.map(([id, name]) => (
              <button key={id} onClick={() => { setTab(id); sfx("tick"); }}
                className={`tabbtn font-code text-[12px] px-3.5 py-1.5 rounded-md border border-transparent text-mut ${tab === id ? "active" : "hover:text-ink"}`}>
                {name}
              </button>
            ))}
          </div>

          <div className="p-5">
            {/* ================= ОБЗОР ================= */}
            {tab === "dash" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                  <StatTile label="Столовая · сегодня" value={cnt.din} tone="text-sig" />
                  <StatTile label="Ресторан · сегодня" value={cnt.rest} tone="text-sig" />
                  <StatTile label="Без карты (лазер)" value={cnt.laser} tone="text-warn" />
                  <StatTile label="Повторный проход" value={cnt.rep} tone="text-alarm" />
                  <StatTile label="Прочие отказы" value={cnt.deny} tone="text-mut" />
                  <StatTile label="Карт в базе" value={store.cards.length} tone="text-amber" />
                </div>
                <div className="grid lg:grid-cols-3 gap-4">
                  <div className="panel p-4 lg:col-span-1">
                    <div className="lbl">Текущий период</div>
                    <div className={`font-disp text-xl ${p >= 0 ? "text-sig" : "text-warn"}`}>
                      {p >= 0 ? PERIOD_NAMES[p] : "Вне расписания"}
                    </div>
                    <div className="font-code text-[12px] text-mut mt-1">
                      {p >= 0 ? `${minsToStr(store.schedule[p][0])} – ${minsToStr(store.schedule[p][1])}` : "ближайший — по расписанию"}
                    </div>
                    <div className="mt-4 space-y-2 text-[12.5px]">
                      {store.schedule.map((s, i) => (
                        <div key={i} className="flex justify-between font-code">
                          <span className={i === p ? "text-amber" : "text-mut"}>{PERIOD_NAMES[i]}</span>
                          <span className="text-ink">{minsToStr(s[0])}–{minsToStr(s[1])}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="panel p-4">
                    <div className="lbl">Статус терминалов</div>
                    {[0, 1].map((t) => (
                      <div key={t} className="flex items-center justify-between py-2 border-b border-line last:border-0">
                        <span className="text-[13px]">{PLACE_NAMES[t]}</span>
                        <div className="flex items-center gap-3 font-code text-[11px] text-mut">
                          <span className="flex items-center gap-1.5"><Led color="#4da6ff" on blink /> охрана</span>
                          <span className="flex items-center gap-1.5"><Led color="#43de8b" on pulse /> ESP-NOW</span>
                          <span className="text-sig">онлайн</span>
                        </div>
                      </div>
                    ))}
                    <div className="mt-3 text-[11.5px] text-dim leading-relaxed">
                      Синхронизация между терминалами: статистика столовой и ресторана видна с любого рабочего места.
                    </div>
                  </div>
                  <div className="panel p-4">
                    <div className="lbl">Последние события</div>
                    <div className="space-y-1.5 mt-1 max-h-44 overflow-y-auto">
                      {store.visits.slice(-9).reverse().map((v, i) => (
                        <div key={i} className="font-code text-[11.5px] flex gap-2 logline">
                          <span className="text-dim flex-none">{v.tm}</span>
                          <span className={v.kind === 0 ? "text-sig" : v.kind === 1 ? "text-warn" : "text-alarm"}>{KIND_NAMES[v.kind]}</span>
                          <span className="text-mut truncate">#{v.gid || "—"} {PLACE_NAMES[v.place]}</span>
                        </div>
                      ))}
                      {store.visits.length === 0 && <div className="text-dim text-[12px]">Пока пусто — проверьте терминалы в разделе 01.</div>}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ================= КАРТЫ ================= */}
            {tab === "cards" && (
              <div className="space-y-4">
                <div className="panel p-4">
                  <div className="lbl !text-amber">Выдача карты гостя (ресепшн)</div>
                  <div className="grid md:grid-cols-[1fr_1fr_auto] gap-3 items-end">
                    <Field label="Имя гостя / № брони">
                      <input className="inp" value={cName} onChange={(e) => setCName(e.target.value)}
                        autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                        placeholder="IVANOV · №204" onKeyDown={(e) => e.key === "Enter" && issue()} />
                    </Field>
                    <Field label="Место" hint={`Следующий ID: #${2 * store.cnt[cPlace] + (cPlace === 0 ? 1 : 2)} (${cPlace === 0 ? "нечётный — столовая" : "чётный — ресторан"})`}>
                      <select className="inp" value={cPlace} onChange={(e) => setCPlace(Number(e.target.value) as 0 | 1)}>
                        <option value={0}>Столовая (ID 1, 3, 5…)</option>
                        <option value={1}>Ресторан (ID 2, 4, 6…)</option>
                      </select>
                    </Field>
                    <button className="btn btn-amber" onClick={issue}>ВЫДАТЬ КАРТУ</button>
                  </div>
                </div>
                <div className="panel p-4 overflow-x-auto">
                  <div className="lbl">База карт · {store.cards.length}</div>
                  <table className="w-full font-code text-[12.5px]">
                    <thead>
                      <tr className="text-dim text-left text-[10.5px] uppercase tracking-wider">
                        <th className="py-2 pr-3">ID</th><th className="pr-3">Место</th><th className="pr-3">Имя</th>
                        <th className="pr-3">UID</th><th className="pr-3">Статус</th><th className="pr-3" />
                      </tr>
                    </thead>
                    <tbody>
                      {store.cards.map((c) => (
                        <tr key={c.uid} className="border-t border-line hover:bg-panel2 transition-colors">
                          <td className="py-2 pr-3 text-amber font-bold">#{c.id}</td>
                          <td className="pr-3">{PLACE_NAMES[c.place]}</td>
                          <td className="pr-3">{c.name}</td>
                          <td className="pr-3 text-mut">{c.uid}</td>
                          <td className="pr-3">{c.blocked ? <span className="text-alarm">ЗАБЛОКИРОВАНА</span> : <span className="text-sig">активна</span>}</td>
                          <td className="pr-1 text-right whitespace-nowrap">
                            <button className="btn btn-sm mr-1.5" onClick={() => {
                              update((s) => { const f = s.cards.find((x) => x.uid === c.uid); if (f) f.blocked = !f.blocked; });
                              say(c.blocked ? `Карта #${c.id} разблокирована` : `Карта #${c.id} заблокирована`);
                            }}>{c.blocked ? "Разблок." : "Блок"}</button>
                            <button className="btn btn-sm btn-danger" onClick={() => {
                              update((s) => { s.cards = s.cards.filter((x) => x.uid !== c.uid); });
                              say(`Карта #${c.id} удалена`);
                            }}>Удалить</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {store.cards.length === 0 && <div className="text-dim text-[12.5px] py-4">Карты ещё не выдавались.</div>}
                </div>
              </div>
            )}

            {/* ================= РАСПИСАНИЕ ================= */}
            {tab === "sched" && (
              <div className="panel p-5 max-w-3xl">
                <div className="lbl !text-amber">Периоды посещения · одно посещение гостя за период</div>
                <div className="grid md:grid-cols-3 gap-4 mt-2">
                  {sched.map((row, i) => (
                    <div key={i} className="border border-line rounded-lg p-3.5">
                      <div className="font-disp text-[13px] mb-3">{PERIOD_NAMES[i]}</div>
                      <Field label="Начало">
                        <input type="time" className="inp" value={minsToStr(row[0])}
                          onChange={(e) => { const [h, m] = e.target.value.split(":").map(Number); setSched(s => s.map((r, j) => j === i ? [+h * 60 + m, r[1]] as [number, number] : r)); }} />
                      </Field>
                      <div className="h-2.5" />
                      <Field label="Конец">
                        <input type="time" className="inp" value={minsToStr(row[1])}
                          onChange={(e) => { const [h, m] = e.target.value.split(":").map(Number); setSched(s => s.map((r, j) => j === i ? [r[0], +h * 60 + m] as [number, number] : r)); }} />
                      </Field>
                    </div>
                  ))}
                </div>
                <button className="btn btn-amber mt-4" onClick={saveSched}>СОХРАНИТЬ РАСПИСАНИЕ</button>
                <div className="text-[11.5px] text-dim mt-3">По умолчанию: завтрак 08:30–11:30 · обед 13:30–15:30 · ужин 18:00–20:00.</div>
              </div>
            )}

            {/* ================= ОТЧЁТЫ ================= */}
            {tab === "rep" && (
              <div className="space-y-4">
                <div className="panel p-4">
                  <div className="lbl !text-amber">Отчёт по посещениям · только для администратора</div>
                  <div className="grid md:grid-cols-[1fr_1fr_1fr_auto_auto] gap-3 items-end">
                    <Field label="С даты"><input type="date" className="inp" value={rFrom} onChange={(e) => setRFrom(e.target.value)} /></Field>
                    <Field label="По дату"><input type="date" className="inp" value={rTo} onChange={(e) => setRTo(e.target.value)} /></Field>
                    <Field label="Формат">
                      <select className="inp" value={rFmt} onChange={(e) => setRFmt(e.target.value)}>
                        <option value="csv">CSV (Excel)</option><option value="html">HTML</option><option value="txt">TXT</option>
                      </select>
                    </Field>
                    <button className="btn btn-amber" onClick={dlReport}>СКАЧАТЬ</button>
                    <div className="flex gap-2">
                      <button className="btn btn-green" onClick={() =>
                        S("mailEn") === "1" ? (sfx("ok"), say(`Отчёт отправлен на ${S("mailTo", "почту администратора")} (симуляция)`)) : say("E-mail выключен во вкладке «Уведомления»", true)
                      }>E-MAIL</button>
                      <button className="btn btn-green" onClick={() =>
                        S("folderEn") === "1" ? (sfx("ok"), say("Отчёт сохранён в сетевую папку (симуляция)")) : say("Сетевая папка выключена во вкладке «Уведомления»", true)
                      }>В ПАПКУ</button>
                    </div>
                  </div>
                  <div className="text-[11.5px] text-dim mt-3">
                    В конце периода бот Telegram присылает итог одной строкой; в 23:55 суточный отчёт уходит на e-mail и в сетевую папку автоматически (если включено).
                  </div>
                </div>
                <div className="panel p-4 overflow-x-auto">
                  <div className="lbl">Предпросмотр · {reportRows.length} строк</div>
                  <table className="w-full font-code text-[12px]">
                    <thead>
                      <tr className="text-dim text-left text-[10.5px] uppercase tracking-wider">
                        <th className="py-2 pr-3">Дата</th><th className="pr-3">Время</th><th className="pr-3">Место</th>
                        <th className="pr-3">N</th><th className="pr-3">Имя</th><th className="pr-3">Событие</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportRows.slice(0, 12).map((v, i) => (
                        <tr key={i} className="border-t border-line">
                          <td className="py-1.5 pr-3 text-mut">{v.date}</td>
                          <td className="pr-3">{v.tm}</td>
                          <td className="pr-3">{PLACE_NAMES[v.place]}</td>
                          <td className="pr-3 text-amber">#{v.gid || "—"}</td>
                          <td className="pr-3">{v.name}</td>
                          <td className={`pr-3 ${v.kind === 0 ? "text-sig" : v.kind === 1 ? "text-warn" : "text-alarm"}`}>{KIND_NAMES[v.kind]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {reportRows.length === 0 && <div className="text-dim text-[12.5px] py-4">За период {rFrom}…{rTo} событий нет.</div>}
                </div>
              </div>
            )}

            {/* ================= СЕТЬ ================= */}
            {tab === "net" && (
              <div className="grid lg:grid-cols-2 gap-4">
                <div className="panel p-4 space-y-3">
                  <div className="lbl !text-amber">Wi-Fi и точка доступа</div>
                  <Field label="Имя сети (SSID)">
                    <input className="inp" defaultValue={S("ssid")} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                      placeholder="HOTEL_GUEST" onBlur={(e) => setS("ssid", e.target.value)} />
                  </Field>
                  <Field label="Пароль Wi-Fi">
                    <input className="inp" type="password" defaultValue={S("wpass")} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                      onBlur={(e) => setS("wpass", e.target.value)} />
                  </Field>
                  <Field label="Пароль точки доступа T32-XXXX (WPA2)" hint="Минимум 8 символов; показывается на LCD в режиме AP (FIX 11)">
                    <input className="inp" type="password" defaultValue={S("apPass", "talon3232")} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                      onBlur={(e) => { if (e.target.value.length >= 8) setS("apPass", e.target.value); else say("Пароль точки доступа: минимум 8 символов", true); }} />
                  </Field>
                  <Field label="Пароль администратора панели" hint="Сейчас действует сразу после сохранения">
                    <input className="inp" type="password" defaultValue={store.adminPass} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                      onBlur={(e) => { if (e.target.value.length >= 4) { update((s) => { s.adminPass = e.target.value; }); say("Пароль администратора обновлён"); } else say("Минимум 4 символа", true); }} />
                  </Field>
                  <button className="btn btn-amber" onClick={() => { sfx("ok"); say("Сетевые настройки сохранены · переподключение…"); }}>СОХРАНИТЬ</button>
                </div>
                <div className="panel p-4 space-y-3">
                  <div className="lbl !text-amber">Ethernet W5500</div>
                  <Field label="Режим подключения">
                    <div className="flex gap-2">
                      {[["wifi", "Wi-Fi"], ["eth", "Ethernet (W5500)"]].map(([v, l]) => (
                        <button key={v} className={`btn btn-sm flex-1 ${netMode === v ? "btn-amber" : ""}`}
                          onClick={() => { setNetMode(v); setS("netMode", v); say(v === "eth" ? "Режим Ethernet: DHCP-запрос W5500… фолбэк на Wi-Fi при ошибке (FIX 09)" : "Режим Wi-Fi"); }}>
                          {l}
                        </button>
                      ))}
                    </div>
                  </Field>
                  <div className="pt-1"><Toggle on={dhcp} onChange={(v) => { setDhcp(v); setS("dhcp", v ? "1" : "0"); }} label="DHCP (автоматический IP)" /></div>
                  {!dhcp && (
                    <div className="grid grid-cols-3 gap-2.5">
                      <Field label="IP"><input className="inp" defaultValue={S("ip", "192.168.1.150")} onBlur={(e) => setS("ip", e.target.value)} /></Field>
                      <Field label="Шлюз"><input className="inp" defaultValue={S("gw", "192.168.1.1")} onBlur={(e) => setS("gw", e.target.value)} /></Field>
                      <Field label="Маска"><input className="inp" defaultValue={S("mask", "255.255.255.0")} onBlur={(e) => setS("mask", e.target.value)} /></Field>
                    </div>
                  )}
                  <div className="text-[11.5px] text-dim leading-relaxed border-t border-line pt-3">
                    SPI-шина общая с MFRC522: SCK 18 · MISO 19 · MOSI 23, CS W5500 = GPIO15.
                    Нет линка 20 с → авто-возврат на Wi-Fi с сохранением режима.
                  </div>
                </div>
              </div>
            )}

            {/* ================= УВЕДОМЛЕНИЯ ================= */}
            {tab === "ntf" && (
              <div className="grid lg:grid-cols-2 gap-4">
                <div className="panel p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="lbl !text-amber !mb-0">Telegram-бот</div>
                    <Toggle on={S("tgEn") === "1"} onChange={(v) => { setS("tgEn", v ? "1" : "0"); say(v ? "Telegram включён" : "Telegram выключен"); }} label="включено" />
                  </div>
                  <Field label="Токен бота (@BotFather)">
                    <input className="inp" defaultValue={S("tgTok")} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                      placeholder="123456789:AAF…" onBlur={(e) => setS("tgTok", e.target.value)} />
                  </Field>
                  <Field label="Chat ID администратора">
                    <input className="inp" defaultValue={S("tgChat")} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                      placeholder="-100123456789" onBlur={(e) => setS("tgChat", e.target.value)} />
                  </Field>
                  <div className="flex gap-2">
                    <button className="btn btn-amber" onClick={() => { sfx("ok"); say("Настройки Telegram сохранены"); }}>СОХРАНИТЬ</button>
                    <button className="btn" onClick={() => S("tgEn") === "1" ? say("Тестовое сообщение отправлено ботом (симуляция)") : say("Сначала включите Telegram", true)}>ТЕСТ</button>
                  </div>
                  <div className="text-[11.5px] text-dim">Команды: /stat — сводка · /report — CSV за сегодня. В конце периода — итог одной строкой.</div>
                </div>
                <div className="space-y-4">
                  <div className="panel p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="lbl !text-amber !mb-0">E-mail · Yandex / Mail.ru (SSL 465)</div>
                      <Toggle on={S("mailEn") === "1"} onChange={(v) => { setS("mailEn", v ? "1" : "0"); say(v ? "E-mail включён" : "E-mail выключен"); }} label="включено" />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Field label="SMTP-сервер">
                        <select className="inp" defaultValue={S("mailHost", "smtp.yandex.ru")} onChange={(e) => setS("mailHost", e.target.value)}>
                          <option value="smtp.yandex.ru">smtp.yandex.ru</option>
                          <option value="smtp.mail.ru">smtp.mail.ru</option>
                        </select>
                      </Field>
                      <Field label="Кому (администратор)">
                        <input className="inp" defaultValue={S("mailTo")} onBlur={(e) => setS("mailTo", e.target.value)} placeholder="admin@yandex.ru" />
                      </Field>
                      <Field label="Логин (ящик)">
                        <input className="inp" defaultValue={S("mailLogin")} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} onBlur={(e) => setS("mailLogin", e.target.value)} />
                      </Field>
                      <Field label="Пароль приложения">
                        <input className="inp" type="password" defaultValue={S("mailPass")} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} onBlur={(e) => setS("mailPass", e.target.value)} />
                      </Field>
                    </div>
                    <button className="btn btn-amber" onClick={() => { sfx("ok"); say("Настройки e-mail сохранены"); }}>СОХРАНИТЬ</button>
                  </div>
                  <div className="panel p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="lbl !text-amber !mb-0">Сетевая папка (WebDAV PUT)</div>
                      <Toggle on={S("folderEn") === "1"} onChange={(v) => { setS("folderEn", v ? "1" : "0"); say(v ? "Сетевая папка включена" : "Сетевая папка выключена"); }} label="включено" />
                    </div>
                    <Field label="URL папки">
                      <input className="inp" defaultValue={S("folderUrl")} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                        placeholder="http://nas.local:5005/reports" onBlur={(e) => setS("folderUrl", e.target.value)} />
                    </Field>
                    <button className="btn btn-amber" onClick={() => { sfx("ok"); say("Настройки папки сохранены"); }}>СОХРАНИТЬ</button>
                  </div>
                </div>
              </div>
            )}

            {/* ================= СИСТЕМА ================= */}
            {tab === "sys" && (
              <div className="grid lg:grid-cols-2 gap-4">
                <div className="panel p-4 space-y-3">
                  <div className="lbl !text-amber">Роли терминалов объекта</div>
                  {[["Ресепшн · ROLE 0", "выдача карт, учёт по чётности ID"], ["Столовая · ROLE 1", "валидатор + лазер, нечётные ID"], ["Ресторан · ROLE 2", "валидатор + лазер, чётные ID"]].map(([t, d]) => (
                    <div key={t} className="flex items-center justify-between border border-line rounded-lg px-3.5 py-2.5">
                      <div><div className="text-[13.5px]">{t}</div><div className="text-[11.5px] text-dim">{d}</div></div>
                      <span className="chip !text-sig !border-[#2c6a4a]">онлайн</span>
                    </div>
                  ))}
                  <div className="text-[11.5px] text-dim">Роль каждого терминала задаётся в его собственной панели (Система → Роль).</div>
                </div>
                <div className="panel p-4 space-y-4">
                  <div>
                    <div className="lbl !text-amber">Сервисная карта администратора</div>
                    <div className="text-[12.5px] text-mut mb-2">Обходит антиповтор (FIX 04) — для сервисных проверок в любое время.</div>
                    <div className="chip">UID: {S("serviceUid", "не назначена")}</div>
                    <button className="btn btn-sm ml-2.5" onClick={() => {
                      const uid = store.cards[0]?.uid ?? "F0 00 00 01";
                      setS("serviceUid", uid); say(`Сервисная карта назначена: ${uid}`);
                    }}>НАЗНАЧИТЬ</button>
                  </div>
                  <div className="border-t border-line pt-4">
                    <div className="lbl">Данные демо-модели</div>
                    <button className="btn btn-danger" onClick={() => {
                      localStorage.removeItem("t32:store:v1");
                      window.dispatchEvent(new Event("t32store"));
                      say("Демо-данные сброшены к заводским");
                    }}>СБРОСИТЬ ДЕМО-ДАННЫЕ</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  );
}
