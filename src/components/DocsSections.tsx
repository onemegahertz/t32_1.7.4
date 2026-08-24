import { BOM, GUIDE, FIXES, buildBomCsv, buildManualTxt } from "../data/docs";
import { download, Reveal, SectionHead } from "./ui";

/* ================= 05 КОМПЛЕКТУЮЩИЕ ================= */
export function BomSection() {
  const total = BOM.reduce((a, g) => a + g.items.length, 0);
  return (
    <section id="bom" className="scroll-mt-24">
      <SectionHead num="05" title="Комплектующие · три рабочих места"
        sub={`Полный список к закупке: ресепшн (выдача карт), столовая и ресторан (валидаторы с лазерной охраной). ${total} позиций — всё, что нужно для запуска из коробки.`} />

      <Reveal>
        <div className="flex items-center gap-2.5 mb-5 flex-wrap">
          <button className="btn btn-amber btn-sm" onClick={() => download("T32_komplekt.csv", buildBomCsv(), "text/csv;charset=utf-8")}>Скачать список (CSV)</button>
          <button className="btn btn-sm" onClick={() => download("T32_instrukcia.txt", buildManualTxt(), "text/plain;charset=utf-8")}>Скачать инструкцию (TXT)</button>
          <span className="chip">цены ориентировочные: ~3 500 ₽ на терминал</span>
        </div>
      </Reveal>

      <div className="grid lg:grid-cols-2 gap-4">
        {BOM.map((g, gi) => (
          <Reveal key={g.title} delay={(gi % 2) * 90}>
            <div className="panel overflow-hidden h-full">
              <div className="px-4 py-3 border-b border-line flex items-center justify-between bg-panel2">
                <div className="font-disp text-[13.5px]">{g.title}</div>
                <span className={`chip ${g.tag === "SITE" ? "!text-aqua !border-[#2a5a56]" : "!text-amber !border-[#8a6428]"}`}>{g.tag}</span>
              </div>
              <table className="w-full text-[13px]">
                <tbody>
                  {g.items.map((it) => (
                    <tr key={it.name} className="border-b border-line last:border-0 hover:bg-panel2 transition-colors">
                      <td className="px-4 py-2.5 align-top">{it.name}</td>
                      <td className="py-2.5 font-code text-amber font-bold whitespace-nowrap align-top">{it.qty}</td>
                      <td className="py-2.5 pr-4 text-dim text-[11.5px] align-top max-w-[220px]">{it.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        ))}
      </div>

      <Reveal delay={100}>
        <div className="panel p-4 mt-5 border-l-2 !border-l-aqua">
          <div className="text-[13px] leading-relaxed text-mut">
            <span className="text-aqua font-code text-[11px] uppercase tracking-wider">Совет закупщика: </span>
            берите RFID-модули с запасом 2–3 шт. от разных продавцов (встречается брак), карты MIFARE Classic 1K — только <b className="text-ink">новые</b>
            (с заводским ключом FF FF FF FF FF FF — иначе прошивка не сможет записать ID в блок 4). Лазерный комплект «излучатель + фотоприёмник» обычно продаётся парой.
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/* ================= 06 УСТАНОВКА ================= */
export function GuideSection() {
  return (
    <section id="guide" className="scroll-mt-24">
      <SectionHead num="06" title="Установка и запуск"
        sub="Десять шагов от пустого ESP32 до работающей системы. Всё через Arduino IDE 2.x — без PlatformIO, без командной строки." />
      <div className="space-y-3">
        {GUIDE.map((s, i) => (
          <Reveal key={s.title} delay={(i % 4) * 60}>
            <div className="panel p-4 flex gap-4 items-start transition-transform duration-200 hover:translate-x-1">
              <div className="font-disp text-[22px] text-amber w-11 flex-none leading-none pt-0.5">{String(i + 1).padStart(2, "0")}</div>
              <div className="min-w-0">
                <div className="font-disp text-[14px] mb-1">{s.title}</div>
                <div className="text-[13px] text-mut leading-relaxed">{s.text}</div>
                {s.code && <pre className="mini mt-2.5">{s.code}</pre>}
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ================= 07 ЖУРНАЛ ИСПРАВЛЕНИЙ ================= */
export function FixSection() {
  return (
    <section id="fixes" className="scroll-mt-24">
      <SectionHead num="07" title="Журнал изменений v1.7.4 · FIX 01–12"
        sub="Каждое замечание прошлой сборки закрыто точечным исправлением и проверено на компиляцию под Arduino Core 3.x." />
      <div className="grid md:grid-cols-2 gap-4">
        {FIXES.map((f, i) => (
          <Reveal key={f.id} delay={(i % 2) * 80}>
            <div className="panel p-4 h-full flex flex-col gap-3 transition-all duration-200 hover:border-[#3a5273] hover:-translate-y-0.5">
              <div className="flex items-center gap-3">
                <span className="chip !text-amber !border-[#8a6428] !font-bold">{f.id}</span>
                <span className="font-disp text-[13.5px] leading-snug">{f.title}</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                <div>
                  <div className="font-code text-[9.5px] uppercase tracking-[0.16em] text-alarm mb-1">было</div>
                  <pre className="mini !border-[#3a2327]">{f.was}</pre>
                </div>
                <div>
                  <div className="font-code text-[9.5px] uppercase tracking-[0.16em] text-sig mb-1">стало</div>
                  <pre className="mini !border-[#1f3d2c]">{f.now}</pre>
                </div>
              </div>
              <div className="text-[12px] text-mut leading-relaxed mt-auto pt-1 border-t border-line">{f.note}</div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
