import { useState } from "react";
import { WIRING, buildWiringHtml } from "../data/docs";
import { download, Reveal, SectionHead } from "./ui";

interface Mod { key: string; name: string; sub: string; x: number; y: number; w: number; h: number; color: string }

const MODULES: Mod[] = [
  { key: "rc", name: "MFRC522", sub: "RFID · SPI · 3.3V", x: 40, y: 74, w: 250, h: 126, color: "#ffb454" },
  { key: "eth", name: "W5500", sub: "Ethernet · SPI · CS GPIO15", x: 40, y: 240, w: 250, h: 100, color: "#4da6ff" },
  { key: "laser", name: "Лазер + фотоприёмник", sub: "ключ GPIO13 · датчик GPIO34", x: 40, y: 380, w: 250, h: 104, color: "#ff5d5d" },
  { key: "lcd", name: "LCD 1602 + DS3231", sub: "I2C · SDA 21 / SCL 22", x: 650, y: 74, w: 250, h: 126, color: "#39d0c4" },
  { key: "lamps", name: "Лампы З/К/О/С", sub: "GPIO 25 · 26 · 27 · 14", x: 650, y: 240, w: 250, h: 118, color: "#43de8b" },
  { key: "buz", name: "Зуммер", sub: "GPIO32 · активный", x: 650, y: 400, w: 250, h: 84, color: "#ff9f43" },
];

/* трассы: [цвет, путь от модуля к пину ESP32] */
const TRACES: { key: string; color: string; d: string; w?: number }[] = [
  // MFRC522 -> SPI
  { key: "rc", color: "#ffb454", d: "M290 100 H340 V112 H382" },          // CS GPIO5
  { key: "rc", color: "#ffb454", d: "M290 128 H322 V148 H382" },          // RST GPIO4
  { key: "rc", color: "#ffb454", d: "M290 156 H340 V184 H382", w: 1.6 },  // SCK 18
  { key: "rc", color: "#ffb454", d: "M290 172 H340 V220 H382", w: 1.6 },  // MISO 19
  { key: "rc", color: "#ffb454", d: "M290 188 H340 V256 H382", w: 1.6 },  // MOSI 23
  // W5500 -> SPI (общая шина) + CS
  { key: "eth", color: "#4da6ff", d: "M290 268 H340 V184 H340", w: 1.6 },
  { key: "eth", color: "#4da6ff", d: "M340 184 V184", w: 0 },
  { key: "eth", color: "#4da6ff", d: "M290 292 H356 V292 H382" },         // CS GPIO15
  { key: "eth", color: "#4da6ff", d: "M340 184 V256 H340", w: 0 },
  // Лазер
  { key: "laser", color: "#ff5d5d", d: "M290 412 H362 V328 H382" },       // GPIO13 ключ
  { key: "laser", color: "#ff5d5d", d: "M290 442 H370 V364 H382" },       // GPIO34 датчик
  // LCD + RTC -> I2C
  { key: "lcd", color: "#39d0c4", d: "M650 106 H600 V112 H560", w: 1.6 }, // SDA 21
  { key: "lcd", color: "#39d0c4", d: "M650 134 H600 V148 H560", w: 1.6 }, // SCL 22
  // Лампы (каждая своим цветом)
  { key: "lamps", color: "#43de8b", d: "M650 262 H600 V200 H560" },
  { key: "lamps", color: "#ff5d5d", d: "M650 286 H600 V236 H560" },
  { key: "lamps", color: "#ff9f43", d: "M650 310 H600 V272 H560" },
  { key: "lamps", color: "#4da6ff", d: "M650 334 H600 V308 H560" },
  // Зуммер
  { key: "buz", color: "#ff9f43", d: "M650 436 H600 V364 H560" },
];

const LEFT_PINS: [string, number][] = [["GPIO5", 112], ["GPIO4", 148], ["GPIO18 SCK", 184], ["GPIO19 MISO", 220], ["GPIO23 MOSI", 256], ["GPIO15", 292], ["GPIO13", 328], ["GPIO34", 364]];
const RIGHT_PINS: [string, number][] = [["GPIO21 SDA", 112], ["GPIO22 SCL", 148], ["GPIO25", 200], ["GPIO26", 236], ["GPIO27", 272], ["GPIO14", 308], ["GPIO32", 364]];

export default function WiringSection() {
  const [hover, setHover] = useState<string | null>(null);

  return (
    <section id="wiring" className="scroll-mt-24">
      <SectionHead num="04" title="Схема подключения"
        sub="Одна схема на все три рабочих места: на ресепшн лазер и лампы (кроме зелёной) можно не ставить — прошивка отключит их сама. Наведите курсор на модуль, чтобы подсветить его линии." />

      <Reveal>
        <div className="panel p-4 md:p-6 mb-5">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
            <div className="font-code text-[11px] uppercase tracking-[0.14em] text-mut">Шина-карта · ESP32 DevKit V1 (30 pin)</div>
            <div className="flex gap-2">
              <button className="btn btn-sm btn-amber" onClick={() => download("T32_wiring.html", buildWiringHtml(), "text/html;charset=utf-8")}>Скачать схему (HTML)</button>
            </div>
          </div>
          <svg viewBox="0 0 940 520" className="w-full h-auto select-none" role="img" aria-label="Схема подключения ESP32">
            {/* ESP32 */}
            <rect x="382" y="60" width="178" height="380" rx="10" fill="#131b26" stroke="#2a3a50" strokeWidth="1.5" />
            <rect x="430" y="44" width="82" height="22" rx="4" fill="#1a2330" stroke="#2a3a50" />
            <text x="471" y="59" textAnchor="middle" fill="#8ca0b8" fontSize="10" fontFamily="JetBrains Mono">micro-USB</text>
            <text x="471" y="120" textAnchor="middle" fill="#e8eef6" fontSize="15" fontFamily="Unbounded, sans-serif" fontWeight="700">ESP32</text>
            <text x="471" y="140" textAnchor="middle" fill="#8ca0b8" fontSize="10.5" fontFamily="JetBrains Mono">DevKit V1</text>
            <rect x="436" y="160" width="70" height="70" rx="4" fill="#0d141d" stroke="#1e2a3a" />
            <text x="471" y="200" textAnchor="middle" fill="#5c7089" fontSize="9" fontFamily="JetBrains Mono">WROOM-32</text>
            <text x="471" y="262" textAnchor="middle" fill="#ffb454" fontSize="10.5" fontFamily="JetBrains Mono">3V3 · GND · VIN</text>
            <text x="471" y="280" textAnchor="middle" fill="#5c7089" fontSize="9" fontFamily="JetBrains Mono">питание 5V/2A</text>
            {LEFT_PINS.map(([n, y]) => (
              <g key={n}>
                <rect x="372" y={y - 7} width="10" height="14" fill="#1a2330" stroke="#33496a" strokeWidth="0.8" />
                <text x="368" y={y + 3.5} textAnchor="end" fill="#8ca0b8" fontSize="9.5" fontFamily="JetBrains Mono">{n}</text>
              </g>
            ))}
            {RIGHT_PINS.map(([n, y]) => (
              <g key={n}>
                <rect x="560" y={y - 7} width="10" height="14" fill="#1a2330" stroke="#33496a" strokeWidth="0.8" />
                <text x="574" y={y + 3.5} fill="#8ca0b8" fontSize="9.5" fontFamily="JetBrains Mono">{n}</text>
              </g>
            ))}
            {/* трассы */}
            {TRACES.filter((t) => t.w !== 0).map((t, i) => (
              <path key={i} d={t.d} fill="none" stroke={t.color}
                strokeWidth={hover === t.key ? (t.w ?? 1.2) + 1.4 : t.w ?? 1.2}
                opacity={hover && hover !== t.key ? 0.13 : 0.95}
                strokeLinejoin="round" style={{ transition: "opacity .2s, stroke-width .15s" }} />
            ))}
            {/* модули */}
            {MODULES.map((m) => {
              const active = hover === m.key;
              return (
                <g key={m.key} onMouseEnter={() => setHover(m.key)} onMouseLeave={() => setHover(null)}
                  style={{ cursor: "pointer", transition: "opacity .2s" }} opacity={hover && !active ? 0.5 : 1}>
                  <rect x={m.x} y={m.y} width={m.w} height={m.h} rx="9"
                    fill={active ? "#182234" : "#101722"} stroke={m.color} strokeWidth={active ? 2 : 1.2}
                    style={{ filter: active ? `drop-shadow(0 0 10px ${m.color}55)` : "none" }} />
                  <text x={m.x + 14} y={m.y + 26} fill="#e8eef6" fontSize="13.5" fontFamily="JetBrains Mono" fontWeight="700">{m.name}</text>
                  <text x={m.x + 14} y={m.y + 44} fill="#8ca0b8" fontSize="10" fontFamily="JetBrains Mono">{m.sub}</text>
                </g>
              );
            })}
          </svg>
          <div className="flex flex-wrap gap-2 mt-3">
            {[["#ffb454", "SPI · MFRC522 (CS 5)"], ["#4da6ff", "Ethernet W5500 (CS 15)"], ["#39d0c4", "I2C · LCD + DS3231"], ["#43de8b", "Лампы 25/26/27/14"], ["#ff9f43", "Зуммер 32"], ["#ff5d5d", "Лазер 13 + датчик 34"]].map(([c, l]) => (
              <span key={l} className="chip"><span className="inline-block w-4 h-[3px] rounded" style={{ background: c as string }} />{l}</span>
            ))}
          </div>
        </div>
      </Reveal>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {WIRING.map((m, i) => (
          <Reveal key={m.module} delay={(i % 3) * 80}>
            <div className="panel overflow-hidden h-full transition-transform duration-200 hover:-translate-y-1"
              onMouseEnter={() => {
                const k = m.module.startsWith("MFRC") ? "rc" : m.module.startsWith("W5500") ? "eth" : m.module.startsWith("LCD") ? "lcd" : m.module.startsWith("Лампы") ? "lamps" : m.module.startsWith("Зуммер") ? "buz" : "laser";
                setHover(k);
              }} onMouseLeave={() => setHover(null)}>
              <div className="px-4 py-2.5 border-b border-line flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: m.color, boxShadow: `0 0 8px ${m.color}` }} />
                <span className="font-disp text-[13px]">{m.module}</span>
                <span className="chip ml-auto">{m.bus}</span>
              </div>
              <table className="w-full font-code text-[12px]">
                <tbody>
                  {m.rows.map((r) => (
                    <tr key={r.pin} className="border-b border-line last:border-0 hover:bg-panel2 transition-colors">
                      <td className="px-4 py-2 text-mut align-top w-[46%]">{r.pin}</td>
                      <td className="py-2 text-amber font-bold align-top whitespace-nowrap">{r.esp}</td>
                      <td className="py-2 pr-4 text-dim text-[11px] align-top">{r.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        ))}
      </div>

      <Reveal delay={120}>
        <div className="panel p-4 mt-5 border-l-2 !border-l-amber">
          <div className="text-[13px] leading-relaxed text-mut">
            <span className="text-amber font-code text-[11px] uppercase tracking-wider">Важно: </span>
            MFRC522 и W5500 питаются строго от <b className="text-ink">3V3</b>; LCD, лазерный излучатель и фотоприёмник — от <b className="text-ink">VIN (5V)</b>; DS3231 — от 3V3 (с батарейкой CR1220).
            SPI-линии короткие и паяные: на макетке свыше 10 см возможны сбои чтения карт. Излучатель лазера включается через ключ на 2N2222 — не вешайте его напрямую на GPIO.
          </div>
        </div>
      </Reveal>
    </section>
  );
}
