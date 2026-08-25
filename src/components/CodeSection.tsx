import { useMemo, useState } from "react";
import { SKETCH, SKETCH_NAME, SKETCH_LIBS } from "../data/sketch";
import { download, Reveal, SectionHead } from "./ui";

/* компактный подсветитель C++ (строки обрабатываются последовательно) */
const KEYWORDS = /\b(void|bool|int|int32_t|uint32_t|uint8_t|uint16_t|long|byte|char|float|String|static|const|return|if|else|for|while|struct|true|false|nullptr|size_t|unsigned|volatile|class|this)\b/;
const TOKEN_RE = /("(?:[^"\\]|\\.)*")|('(?:[^'\\]|\\.)')|(\/\/.*$)|(\b0x[0-9A-Fa-f]+[UL]*\b|\b\d+(?:\.\d+)?[UL]*\b)|(^\s*#\s*\w+)|(\b(?:void|bool|int|int32_t|uint32_t|uint8_t|uint16_t|long|byte|char|float|String|static|const|return|if|else|for|while|struct|true|false|nullptr|size_t|unsigned|volatile)\b)|(\b[A-Z][A-Z0-9_]{2,}\b)|(\bMFRC522\w*|\bWiFi\w*|\bEthernet\w*|\bLittleFS\w*|\bMDNS\w*|\blcd\b|\bmfrc\b|\bserv\b|\brtc\b)/g;

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function colorLine(line: string): string {
  let out = "";
  let last = 0;
  TOKEN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN_RE.exec(line))) {
    out += esc(line.slice(last, m.index));
    const [full, str, chr, com, num, prep, kw, mac, api] = m;
    const cls = str || chr ? "tok-s" : com ? "tok-c" : num ? "tok-n" : prep ? "tok-p" : kw ? "tok-k" : mac ? "tok-d" : api ? "tok-k" : "";
    out += `<span class="${cls}">${esc(full)}</span>`;
    last = m.index + full.length;
  }
  out += esc(line.slice(last));
  return out;
}
void KEYWORDS;

const CHECKS = [
  ["max()/min() не используются — FIX 01", "везде явные сравнения; компилируется на Core 3.x"],
  ["millis() — знаковая разность — FIX 02", "корректно после переполнения через 49,7 сут"],
  ["hd44780 без lcd.init() — FIX 06", "только begin(16,2) + backlight(), автоопределение адреса"],
  ["MFRC522 строго 1.4.12", "API: PICC_IsNewCardPresent / PICC_ReadCardSerial / MIFARE_Write"],
  ["ESP-NOW: сигнатура Core 3.x", "esp_now_recv_info_t в колбэке приёма"],
  ["E-mail: универсальный макрос T32_MAIL_SEND", "работает с любой версией ESP_Mail_Client: 0=старая MailClient.sendMail (по умолчанию), 1=v3 send, 2=v4 sendMail — переключается одной цифрой T32_MAIL_API"],
  ["Зелёный вердикт в единственной точке — FIX 07", "после базы, блок-листа, расписания и «уже посещал»"],
  ["Точка доступа только WPA2 — FIX 11", "пароль мин. 8, показывается на LCD"],
  ["Ethernet W5500 с авто-фолбэком — FIX 09", "DHCP/статика, 20 с без линка → Wi-Fi"],
];

export default function CodeSection() {
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState(false);
  const lines = useMemo(() => SKETCH.split("\n"), []);

  const hits = useMemo(() => {
    if (!q.trim()) return null;
    const needle = q.toLowerCase();
    return lines.map((l) => l.toLowerCase().includes(needle));
  }, [q, lines]);
  const hitCount = hits ? hits.filter(Boolean).length : 0;

  const rendered = useMemo(() => {
    if (hits) {
      const needle = q.toLowerCase();
      return lines.map((line, i) => {
        if (!hits[i]) return null;
        const idx = line.toLowerCase().indexOf(needle);
        return { i, html: esc(line.slice(0, idx)) + `<span class="tok-hit">${esc(line.slice(idx, idx + q.length))}</span>` + esc(line.slice(idx + q.length)) };
      }).filter(Boolean) as { i: number; html: string }[];
    }
    return lines.map((line, i) => ({ i, html: colorLine(line) }));
  }, [lines, hits, q]);

  const kb = (SKETCH.length / 1024).toFixed(1);

  return (
    <section id="code" className="scroll-mt-24">
      <SectionHead num="03" title={`Прошивка ${SKETCH_NAME}`}
        sub="Полный скетч для Arduino IDE 2.x · ESP32 Core 3.x. Один файл — вся система: валидация, лазер, веб-панель, ESP-NOW, Telegram, e-mail, Ethernet W5500." />

      <Reveal>
        <div className="panel p-5 mb-4 border border-[#8a6428] bg-[linear-gradient(120deg,rgba(255,180,84,0.10),rgba(255,180,84,0.02)_55%)] relative overflow-hidden">
          <div className="absolute -right-6 -top-10 w-40 h-40 rounded-full border-[10px] border-[rgba(255,180,84,0.08)]" aria-hidden />
          <div className="flex items-center gap-4 flex-wrap">
            <a href="T32_v174.ino" download="T32_v174.ino"
              className="btn btn-amber !px-6 !py-3 !text-[14px] inline-flex items-center gap-2.5 shadow-[0_0_30px_-8px_rgba(255,180,84,0.8)] hover:shadow-[0_0_40px_-6px_rgba(255,180,84,1)] transition-shadow">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M12 3v12m0 0 4.5-4.5M12 15 7.5 10.5M4 19h16" /></svg>
              СКАЧАТЬ ЧИСТЫЙ T32_v174.ino
            </a>
            <div className="min-w-[260px] flex-1">
              <div className="font-disp text-[14px]">Прямая ссылка на файл прошивки</div>
              <div className="text-[12px] text-mut mt-0.5 leading-relaxed">
                Файл лежит в корне сайта и отдаётся как есть — ссылка{" "}
                <span className="font-code text-amber select-all">…/T32_v174.ino</span> сработает,{" "}
                <b className="text-ink">даже если сама панель не прогрузилась</b>. В нём только C++-код,
                без каких-либо обёрток.
              </div>
            </div>
            <div className="flex flex-col gap-1 font-code text-[11px] text-dim">
              <span>1719 строк · Core 3.x</span>
              <span className="text-sig">✓ sendMail() · ✓ c-&gt;name · ✓ hd44780</span>
            </div>
          </div>
        </div>
      </Reveal>

      <Reveal>
        <div className="panel p-4 mb-4 border-l-2 !border-l-alarm">
          <div className="flex gap-3">
            <svg className="flex-none mt-0.5" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ff5d5d" strokeWidth="2.2">
              <path d="M12 3 2.5 20h19L12 3z" /><path d="M12 10v4.5" /><circle cx="12" cy="17.3" r="0.6" fill="#ff5d5d" />
            </svg>
            <div className="text-[13px] leading-relaxed">
              <span className="text-alarm font-bold">В .ino должен попасть ТОЛЬКО C++-код прошивки.</span>{" "}
              Если в Arduino IDE сыплются <span className="font-code text-[12px] text-mut">'SKETCH_LIBS' does not name a type</span>,{" "}
              <span className="font-code text-[12px] text-mut">expected unqualified-id before '++'</span> или{" "}
              <span className="font-code text-[12px] text-mut">redefinition of 'lcd' / 'struct Cfg'</span> — значит в файл случайно
              вставлен служебный TS-обёрточный код сайта или прошивка задвоена. Лечение: откройте файл в IDE, нажмите{" "}
              <b className="text-ink">Ctrl+A → Delete</b>, затем скачайте чистый файл кнопкой ниже и откройте его (File → Open).
              Проверка: файл начинается с комментария <span className="font-code text-[12px] text-amber">/* … T-32 v1.7.4 …</span> и
              не содержит слов <span className="font-code text-[12px] text-mut">export</span>,{" "}
              <span className="font-code text-[12px] text-mut">String.raw</span>,{" "}
              <span className="font-code text-[12px] text-mut">SKETCH_LIBS</span>.
            </div>
          </div>
        </div>
      </Reveal>

      <Reveal>
        <div className="grid lg:grid-cols-[1fr_330px] gap-4 items-start">
          <div className="panel overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-2.5 border-b border-line bg-panel2 flex-wrap">
              <span className="font-code text-[12.5px] text-amber">{SKETCH_NAME}</span>
              <span className="chip">{lines.length} строк</span>
              <span className="chip">{kb} КБ</span>
              <span className="chip !text-sig !border-[#2c6a4a]">Core 3.x ✓</span>
              <span className="ml-auto flex items-center gap-2 flex-wrap">
                <input className="inp !w-44 !py-1.5 !text-[12px]" placeholder="Поиск по коду…"
                  value={q} onChange={(e) => setQ(e.target.value)} />
                {q && <span className="chip !text-amber !border-[#8a6428]">{hitCount}</span>}
                <button className="btn btn-sm" onClick={() => {
                  navigator.clipboard.writeText(SKETCH).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); });
                }}>{copied ? "Скопировано ✓" : "Копировать"}</button>
                <button className="btn btn-sm btn-amber" onClick={() => download(SKETCH_NAME, SKETCH, "text/plain;charset=utf-8")}>Скачать .ino</button>
              </span>
            </div>
            <div className="codebox overflow-auto max-h-[620px] bg-[#0a0f16]">
              <table className="w-full border-collapse">
                <tbody>
                  {rendered.map(({ i, html }) => (
                    <tr key={i}>
                      <td className="ln pl-3 pr-3 select-none w-[1%] whitespace-nowrap border-r border-line">{i + 1}</td>
                      <td className="pl-3 pr-3 whitespace-pre" dangerouslySetInnerHTML={{ __html: html || "&nbsp;" }} />
                    </tr>
                  ))}
                </tbody>
              </table>
              {hits && hitCount === 0 && <div className="p-4 text-dim font-code text-[12px]">Ничего не найдено.</div>}
            </div>
          </div>

          <div className="space-y-4">
            <div className="panel p-4">
              <div className="font-code text-[11px] uppercase tracking-[0.14em] text-amber mb-3">Контроль компиляции</div>
              <ul className="space-y-2.5">
                {CHECKS.map(([t, d]) => (
                  <li key={t} className="flex gap-2.5">
                    <svg className="flex-none mt-0.5" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#43de8b" strokeWidth="2.4"><path d="M4 12.5l5 5L20 6.5" /></svg>
                    <div><div className="text-[12.5px] leading-snug">{t}</div><div className="text-[11px] text-dim leading-snug">{d}</div></div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="panel p-4">
              <div className="font-code text-[11px] uppercase tracking-[0.14em] text-amber mb-3">Библиотеки (точные версии)</div>
              <ul className="space-y-2">
                {SKETCH_LIBS.map((l) => (
                  <li key={l.name} className="border border-line rounded-md px-3 py-2 hover:border-[#3a5273] transition-colors">
                    <div className="font-code text-[12.5px] flex justify-between">
                      <span className="text-ink">{l.name}</span><span className="text-amber">{l.ver}</span>
                    </div>
                    <div className="text-[11px] text-dim leading-snug mt-0.5">{l.note}</div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
