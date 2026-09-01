import { useEffect, useState } from "react";
import SystemSection from "./components/SystemSection";
import AdminSection from "./components/AdminSection";
import CodeSection from "./components/CodeSection";
import WiringSection from "./components/WiringSection";
import { BomSection, GuideSection, FixSection } from "./components/DocsSections";
import { Led, useNow, timeStr, Reveal } from "./components/ui";

const NAV = [
  ["system", "01", "Система"],
  ["admin", "02", "Админ-панель"],
  ["code", "03", "Прошивка"],
  ["wiring", "04", "Схема"],
  ["bom", "05", "Комплектующие"],
  ["guide", "06", "Установка"],
  ["fixes", "07", "FIX 01–12"],
] as const;

function useScrollSpy(): string {
  const [active, setActive] = useState("system");
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); }),
      { rootMargin: "-30% 0px -60% 0px" }
    );
    NAV.forEach(([id]) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);
  return active;
}

function Passport() {
  const rows: [string, string, string][] = [
    ["Платформа", "ESP32 DevKit V1 · Arduino Core 3.x", "#43de8b"],
    ["Рабочие места", "Ресепшн · Столовая · Ресторан", "#ffb454"],
    ["Идентификация", "RFID MFRC522 · MIFARE Classic 1K", "#4da6ff"],
    ["Контроль прохода", "лазерный луч · окно 20 с · охрана", "#ff5d5d"],
    ["Связь", "Wi-Fi + W5500 Ethernet + ESP-NOW + AP WPA2", "#39d0c4"],
    ["Отчёты", "CSV · HTML · TXT → Telegram / e-mail / папка", "#ff9f43"],
  ];
  return (
    <div className="panel p-5 h-full">
      <div className="flex items-center justify-between mb-4">
        <span className="font-code text-[10.5px] uppercase tracking-[0.2em] text-mut">Паспорт системы</span>
        <div className="flex items-center gap-1.5">
          <Led color="#43de8b" on /> <Led color="#ffb454" on blink /> <Led color="#4da6ff" on pulse />
        </div>
      </div>
      <div className="space-y-3">
        {rows.map(([k, v, c]) => (
          <div key={k} className="flex items-start gap-3 group">
            <span className="mt-1.5 flex-none"><Led color={c} on pulse /></span>
            <div className="min-w-0">
              <div className="font-code text-[10px] uppercase tracking-[0.14em] text-dim">{k}</div>
              <div className="text-[13px] text-ink leading-snug group-hover:text-amber transition-colors">{v}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 pt-4 border-t border-line grid grid-cols-3 gap-2 text-center">
        {[["08:30–11:30", "завтрак"], ["13:30–15:30", "обед"], ["18:00–20:00", "ужин"]].map(([t, n]) => (
          <div key={n} className="border border-line rounded-md py-2 hover:border-[#8a6428] transition-colors">
            <div className="font-code text-[11.5px] text-amber">{t}</div>
            <div className="text-[10px] uppercase tracking-wider text-dim">{n}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const now = useNow(1000);
  const active = useScrollSpy();
  return (
    <div className="min-h-screen">
      {/* ================= ШАПКА ================= */}
      <header className="sticky top-0 z-40 border-b border-line bg-[rgba(11,16,23,0.86)] backdrop-blur-md">
        <div className="max-w-[1240px] mx-auto px-4 md:px-6 flex items-center gap-4 h-[58px]">
          <a href="#system" className="flex items-center gap-2.5 flex-none">
            <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden>
              <rect x="4" y="4" width="24" height="24" rx="5" fill="none" stroke="#ffb454" strokeWidth="2" />
              <circle cx="16" cy="16" r="6" fill="none" stroke="#43de8b" strokeWidth="2" />
              <path d="M16 1v4M16 27v4M1 16h4M27 16h4" stroke="#ffb454" strokeWidth="2" />
            </svg>
            <div className="leading-none">
              <div className="font-disp font-bold text-[15px] tracking-wide">Т-32</div>
              <div className="font-code text-[9px] text-dim tracking-[0.18em] mt-1">RFID CONTROL</div>
            </div>
          </a>
          <nav className="flex items-center gap-1 overflow-x-auto flex-1 scrollbar-none px-1">
            {NAV.map(([id, num, name]) => (
              <a key={id} href={`#${id}`}
                className={`navbtn font-code text-[11.5px] px-2.5 py-1.5 rounded-md border border-transparent whitespace-nowrap flex items-center gap-1.5 ${
                  active === id ? "text-amber border-[#8a6428] bg-[rgba(255,180,84,0.07)]" : "text-mut hover:text-ink"}`}>
                <span className="text-dim text-[10px]">{num}</span>{name}
              </a>
            ))}
          </nav>
          <div className="hidden md:flex items-center gap-3 flex-none">
            <span className="chip !text-sig !border-[#2c6a4a]">v1.7.4</span>
            <span className="chip">Core 3.x</span>
            <span className="font-code text-[12px] text-ink tabular-nums">{timeStr(now)}</span>
          </div>
        </div>
      </header>

      {/* ================= ОТКРЫВАЮЩАЯ ПЛАСТИНА ================= */}
      <div className="max-w-[1240px] mx-auto px-4 md:px-6 pt-10 md:pt-14 pb-10">
        <div className="grid lg:grid-cols-[1.25fr_1fr] gap-6 items-stretch">
          <div className="flex flex-col justify-center">
            <Reveal>
              <div className="flex items-center gap-2.5 mb-5 flex-wrap">
                <span className="chip !text-amber !border-[#8a6428]">PROFIRMWARE RELEASE</span>
                <span className="chip">T-32 v1.7.4 · сборка 2026</span>
                <span className="chip !text-aqua !border-[#2a5a56]">FIX 01–12 закрыты</span>
              </div>
            </Reveal>
            <Reveal delay={70}>
              <h1 className="font-disp font-black text-[34px] md:text-[52px] leading-[1.05] tracking-tight">
                Учёт гостей<br />
                <span className="text-amber">столовой</span> и <span className="text-aqua">ресторана</span>
              </h1>
            </Reveal>
            <Reveal delay={140}>
              <p className="text-mut text-[15px] md:text-base leading-relaxed mt-5 max-w-xl">
                Готовая прошивка для трёх рабочих мест гостиницы: ресепшн выдаёт RFID-карту,
                валидатор у входа пускает гостя <b className="text-ink">один раз за период</b>,
                лазерный луч ловит проход без карты, а администратор видит всю статистику
                и отчёты из веб-панели — по Wi-Fi, кабелем W5500 или точке доступа.
              </p>
            </Reveal>
            <Reveal delay={200}>
              <div className="flex items-center gap-3 mt-7 flex-wrap">
                <a href="#system" className="btn btn-amber">▶&nbsp; Живое демо системы</a>
                <a href="#code" className="btn">Скачать прошивку</a>
                <a href="#bom" className="btn">Список деталей</a>
              </div>
            </Reveal>
            <Reveal delay={260}>
              <div className="mt-8 border-t border-line pt-4 overflow-hidden">
                <div className="flex gap-8 whitespace-nowrap font-code text-[11px] text-dim marquee">
                  {[0, 1].map((k) => (
                    <span key={k} className="flex gap-8">
                      <span className="text-amber">▪ ID без пересечений:</span><span>столовая 1,3,5… · ресторан 2,4,6…</span>
                      <span className="text-sig">▪ одно посещение за период</span>
                      <span className="text-warn">▪ лазер: окно прохода 20 с</span>
                      <span className="text-cool">▪ синяя лампа — система на охране</span>
                      <span className="text-alarm">▪ повторный проход — красный + звук</span>
                      <span className="text-aqua">▪ отчёт в 23:55 → e-mail + папка + Telegram</span>
                    </span>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
          <Reveal delay={160}><Passport /></Reveal>
        </div>
      </div>

      {/* ================= РАЗДЕЛЫ ================= */}
      <main className="max-w-[1240px] mx-auto px-4 md:px-6 space-y-20 pb-16">
        <SystemSection />
        <AdminSection />
        <CodeSection />
        <WiringSection />
        <BomSection />
        <GuideSection />
        <FixSection />
      </main>

      {/* ================= ПОДВАЛ ================= */}
      <footer className="border-t border-line bg-panel2">
        <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-8 flex flex-wrap items-center gap-x-8 gap-y-3">
          <div className="flex items-center gap-2.5">
            <Led color="#43de8b" on pulse />
            <span className="font-disp text-[13px]">Т-32 v1.7.4</span>
          </div>
          <span className="font-code text-[11.5px] text-dim">ESP32 DevKit V1 · MFRC522 · W5500 · DS3231 · hd44780 · ESP-NOW</span>
          <span className="ml-auto font-code text-[11.5px] text-dim">
            Пароли из коробки: панель <b className="text-amber">t3232</b> · точка доступа <b className="text-amber">talon3232</b>
          </span>
        </div>
      </footer>

      <style>{`
        .marquee{animation:marq 26s linear infinite}
        @keyframes marq{from{transform:translateX(0)}to{transform:translateX(-50%)}}
        .scrollbar-none::-webkit-scrollbar{display:none}
        .scrollbar-none{scrollbar-width:none}
      `}</style>
    </div>
  );
}
