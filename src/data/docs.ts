// Данные документации Т-32 v1.7.4: комплектующие, подключение, инструкции, FIX-журнал

export interface BomItem { name: string; qty: string; note: string }
export interface BomGroup { title: string; tag: string; items: BomItem[] }

export const BOM: BomGroup[] = [
  {
    title: "Ресепшн — рабочее место выдачи карт",
    tag: "ROLE 0",
    items: [
      { name: "ESP32 DevKit V1 (30 pin)", qty: "1", note: "основной контроллер терминала" },
      { name: "RFID-ридер MFRC522 (SPI, 13.56 МГц)", qty: "1", note: "чтение и запись карт MIFARE Classic 1K" },
      { name: "LCD 1602 с I2C-модулем (PCF8574)", qty: "1", note: "адрес определит библиотека hd44780" },
      { name: "RTC-модуль DS3231", qty: "1", note: "точное время без интернета, батарейка CR1220" },
      { name: "Светодиод зелёный + резистор 220 Ом", qty: "1+1", note: "индикация успешной выдачи" },
      { name: "Зуммер активный 3.3–5 В", qty: "1", note: "сигналы выдачи / отказов" },
      { name: "Карты MIFARE Classic 1K (новые, ключ FF…FF)", qty: "50+", note: "заготовки под гостей" },
      { name: "Блок питания 5 В / 2 А + кабель Micro-USB", qty: "1", note: "или USB от ПК на время наладки" },
      { name: "Макетная плата / монтажная панель + провода", qty: "1 к-т", note: "в корпусе — клеммники" },
    ],
  },
  {
    title: "Столовая — валидатор прохода",
    tag: "ROLE 1",
    items: [
      { name: "ESP32 DevKit V1 (30 pin)", qty: "1", note: "контроллер валидатора" },
      { name: "RFID-ридер MFRC522 (SPI)", qty: "1", note: "валидация карт у входа" },
      { name: "LCD 1602 с I2C-модулем", qty: "1", note: "IP, время, сеть, статус" },
      { name: "RTC-модуль DS3231", qty: "1", note: "общая шина I2C с дисплеем" },
      { name: "Светодиоды ЗЕЛЁНЫЙ / КРАСНЫЙ / ОРАНЖЕВЫЙ / СИНИЙ", qty: "4", note: "вход / запрет / лазер / охрана" },
      { name: "Резисторы 220 Ом", qty: "4", note: "по одному на светодиод" },
      { name: "Зуммер активный", qty: "1", note: "отказ и тревога лазера" },
      { name: "Лазерный модуль 5 В (излучатель) с драйвером", qty: "1", note: "луч через дверной проём" },
      { name: "Фотоприёмник лазерного луча (DO-выход)", qty: "1", note: "пара к излучателю, часто продаётся комплектом" },
      { name: "Транзистор 2N2222 + резистор 1 кОм", qty: "1+1", note: "ключ питания излучателя от GPIO13" },
      { name: "Модуль Ethernet W5500 (опционально)", qty: "1", note: "проводная сеть, SPI, CS=GPIO15" },
      { name: "Блок питания 5 В / 2 А", qty: "1", note: "питание терминала" },
    ],
  },
  {
    title: "Ресторан — валидатор прохода",
    tag: "ROLE 2",
    items: [
      { name: "ESP32 DevKit V1 (30 pin)", qty: "1", note: "контроллер валидатора" },
      { name: "RFID-ридер MFRC522 (SPI)", qty: "1", note: "валидация карт у входа" },
      { name: "LCD 1602 с I2C-модулем", qty: "1", note: "IP, время, сеть, статус" },
      { name: "RTC-модуль DS3231", qty: "1", note: "общая шина I2C с дисплеем" },
      { name: "Светодиоды ЗЕЛЁНЫЙ / КРАСНЫЙ / ОРАНЖЕВЫЙ / СИНИЙ", qty: "4", note: "вход / запрет / лазер / охрана" },
      { name: "Резисторы 220 Ом", qty: "4", note: "по одному на светодиод" },
      { name: "Зуммер активный", qty: "1", note: "отказ и тревога лазера" },
      { name: "Лазерный модуль 5 В + фотоприёмник (комплект)", qty: "1", note: "луч через дверной проём" },
      { name: "Транзистор 2N2222 + резистор 1 кОм", qty: "1+1", note: "ключ питания излучателя от GPIO13" },
      { name: "Модуль Ethernet W5500 (опционально)", qty: "1", note: "проводная сеть, SPI, CS=GPIO15" },
      { name: "Блок питания 5 В / 2 А", qty: "1", note: "питание терминала" },
    ],
  },
  {
    title: "Общее на объект",
    tag: "SITE",
    items: [
      { name: "Wi-Fi роутер 2.4 ГГц", qty: "1", note: "единая сеть для всех терминалов и синхронизации ESP-NOW" },
      { name: "Аккаунт Yandex или Mail.ru", qty: "1", note: "для e-mail отчётов (пароль приложения!)" },
      { name: "Telegram-бот (@BotFather) + Chat ID", qty: "1", note: "уведомления и CSV прямо в мессенджер" },
      { name: "Провода, клеммники, корпуса, стяжки", qty: "к-т", note: "монтаж по месту" },
    ],
  },
];

export interface PinRow { pin: string; esp: string; note: string }
export interface ModuleConn { module: string; color: string; bus: string; rows: PinRow[] }

export const WIRING: ModuleConn[] = [
  {
    module: "MFRC522 (RFID)",
    color: "#ffb454",
    bus: "SPI (общая с W5500)",
    rows: [
      { pin: "SDA (CS)", esp: "GPIO5", note: "выбор чипа ридера" },
      { pin: "SCK", esp: "GPIO18", note: "общая линия SPI" },
      { pin: "MOSI", esp: "GPIO23", note: "общая линия SPI" },
      { pin: "MISO", esp: "GPIO19", note: "общая линия SPI" },
      { pin: "RST", esp: "GPIO4", note: "сброс ридера" },
      { pin: "IRQ", esp: "—", note: "не подключается" },
      { pin: "3.3V / GND", esp: "3V3 / GND", note: "питание строго 3.3 В!" },
    ],
  },
  {
    module: "W5500 (Ethernet, опционально)",
    color: "#4da6ff",
    bus: "SPI (общая с MFRC522)",
    rows: [
      { pin: "CS", esp: "GPIO15", note: "свой chip select" },
      { pin: "SCK / MOSI / MISO", esp: "18 / 23 / 19", note: "общая шина SPI" },
      { pin: "RST / INT", esp: "—", note: "не подключаются" },
      { pin: "VCC / GND", esp: "3V3 / GND", note: "модуль Wiznet W5500" },
    ],
  },
  {
    module: "LCD 1602 I2C + DS3231",
    color: "#39d0c4",
    bus: "I2C (общая шина)",
    rows: [
      { pin: "SDA (оба модуля)", esp: "GPIO21", note: "адрес LCD определит hd44780" },
      { pin: "SCL (оба модуля)", esp: "GPIO22", note: "RTC всегда 0x68" },
      { pin: "VCC LCD", esp: "VIN (5V)", note: "подсветка в полный рост" },
      { pin: "VCC DS3231", esp: "3V3", note: "с батарейкой CR1220" },
      { pin: "GND", esp: "GND", note: "общая земля" },
    ],
  },
  {
    module: "Лампы-индикаторы",
    color: "#43de8b",
    bus: "GPIO выходы",
    rows: [
      { pin: "ЗЕЛЁНАЯ (вход разрешён)", esp: "GPIO25", note: "анод через 220 Ом" },
      { pin: "КРАСНАЯ (вход запрещён)", esp: "GPIO26", note: "анод через 220 Ом" },
      { pin: "ОРАНЖЕВАЯ (лазер)", esp: "GPIO27", note: "анод через 220 Ом" },
      { pin: "СИНЯЯ (охрана, мигает)", esp: "GPIO14", note: "анод через 220 Ом" },
      { pin: "Катоды всех", esp: "GND", note: "или реле/лампы 12 В через драйвер" },
    ],
  },
  {
    module: "Зуммер",
    color: "#ff9f43",
    bus: "GPIO выход",
    rows: [
      { pin: "+ (сигнал)", esp: "GPIO32", note: "активный зуммер, сам генерирует тон" },
      { pin: "−", esp: "GND", note: "" },
    ],
  },
  {
    module: "Лазерный контроль прохода",
    color: "#ff5d5d",
    bus: "Ключ + датчик",
    rows: [
      { pin: "GPIO13 → резистор 1 кОм → база 2N2222", esp: "GPIO13", note: "управление излучателем" },
      { pin: "Коллектор 2N2222 → лазер «−», эмиттер → GND", esp: "—", note: "«+» лазера на 5V (VIN)" },
      { pin: "DO фотоприёмника", esp: "GPIO34", note: "вход-only, калибровка авто" },
      { pin: "VCC / GND фотоприёмника", esp: "VIN / GND", note: "модуль 5 В" },
    ],
  },
];

export const GUIDE: { title: string; text: string; code?: string }[] = [
  {
    title: "Среда: Arduino IDE 2.x + ESP32 Core 3.x",
    text: "Файл → Настройки → «Дополнительные ссылки для Менеджера плат» — добавьте URL и установите пакет «esp32 by Espressif Systems» версии 3.x.",
    code: "https://espressif.github.io/arduino-esp32/package_esp32_index.json",
  },
  {
    title: "Библиотеки (Менеджер библиотек, точные версии)",
    text: "MFRC522 — строго 1.4.12 (автор miguelbalboa). Если ранее ставили «MFRC522v2» — удалите её: там переименован API, именно она даёт ошибку 'no member named PICC_IsNewCardPresent'. Также: hd44780, RTClib, ArduinoJson 7.x, ESP Mail Client — версия ЛЮБАЯ: отправка письма идёт через макрос T32_MAIL_SEND (в начале скетча). По умолчанию T32_MAIL_API 0 = старый API MailClient.sendMail (для библиотеки 2.x и ниже). Если у вас библиотека 3.x — поставьте T32_MAIL_API 1, если 4.x — 2. Ethernet уже встроена в IDE.",
  },
  {
    title: "Настройки платы",
    text: "Плата: «ESP32 Dev Module». Flash Size: 4MB (QIO). Partition Scheme: «Default 4MB with spiffs». PSRAM: disabled. Upload Speed: 921600. Порт — тот, где определился CP210x/CH340.",
  },
  {
    title: "Сборка по схеме",
    text: "Соберите каждый терминал по таблице «Схема подключения»: общая шина SPI (MFRC522 + W5500), общая шина I2C (LCD + DS3231), лампы, зуммер, лазерный ключ на 2N2222. Питание 5 В / 2 А.",
  },
  {
    title: "Загрузка прошивки",
    text: "Откройте скачанный T32_v174.ino (File → Open; IDE сама предложит папку с тем же именем). В файле должен быть ТОЛЬКО C++-код: начинается с «/* … T-32 v1.7.4 …», без export / String.raw / SKETCH_LIBS — иначе будет 'does not name a type' и 'redefinition'. Подключите ESP32, нажмите «Загрузить», откройте Монитор порта (115200) — терминал отчитается о запуске и покажет адрес панели.",
    code: "Монитор порта: 115200 бод\nТерминал запущен: Ресепшн · панель http://t32.local (или 192.168.4.1)",
  },
  {
    title: "Первый вход в панель",
    text: "Wi-Fi ещё не задан — терминал поднимает точку доступа T32-XXXX (пароль talon3232, WPA2, виден на LCD). Подключитесь к ней, откройте http://192.168.4.1 или http://t32.local, пароль администратора t3232.",
  },
  {
    title: "Настройка сети",
    text: "Вкладка «Сеть»: SSID и пароль Wi-Fi (поля не «съедают» буквы — FIX 08), пароль точки доступа (мин. 8), пароль администратора. Если есть W5500 — режим Ethernet (DHCP или статика). При потере линка 20 с — авто-возврат на Wi-Fi.",
  },
  {
    title: "Роли терминалов",
    text: "Вкладка «Система» каждого терминала: Ресепшн / Столовая / Ресторан. Роль определяет всё: выдачу карт, валидацию, лазер и чётность ID (столовая — нечётные 1,3,5…, ресторан — чётные 2,4,6… — пересечение невозможно, FIX 12).",
  },
  {
    title: "Расписание и уведомления",
    text: "Вкладка «Расписание»: завтрак 08:30–11:30, обед 13:30–15:30, ужин 18:00–20:00 (уже по умолчанию, можно менять). «Уведомления»: токен Telegram-бота и Chat ID, e-mail Yandex/Mail.ru (пароль приложения, порт 465), сетевая папка WebDAV. В конце периода бот шлёт итог одной строкой, в 23:55 суточный отчёт уходит на почту и в папку.",
  },
  {
    title: "Выдача карт и проверка",
    text: "На ресепшн: гость → имя → место (Столовая/Ресторан) → «Получить UID» (карта на ридере) → «Выдать карту». ID запишется на карту (блок 4, ключ FF…FF) и в базу. Проверьте на валидаторе: зелёная лампа, лазер гаснет на 20 с; повторная карта в том же периоде — красная + звук; проход без карты — оранжевая + звук.",
  },
];

export interface FixItem { id: string; title: string; was: string; now: string; note: string }

export const FIXES: FixItem[] = [
  {
    id: "FIX 01", title: "max() удалён полностью — компиляция на Core 3.x",
    was: 'j["regLeft"] = g_regUntil ? max(0, (int32_t)(g_regUntil - millis())/1000) : 0;',
    now: 'int32_t regLeft = 0;\nif (g_regUntil > millis()) {\n  regLeft = (int32_t)((g_regUntil - millis()) / 1000);\n}\nj["regLeft"] = regLeft;',
    note: "Макрос max() конфликтует со std::max и ломает сборку на Core 3.x. Заодно убран «заворот» unsigned-вычитания: сравнение выполняется ДО вычитания.",
  },
  {
    id: "FIX 02", title: "Переполнение millis() через 49,7 суток",
    was: "if (millis() - last >= interval) ...\nif (millis() > deadline) ...   // ломается после wrap",
    now: "if ((int32_t)(now - last) >= (int32_t)interval) ...\nif ((int32_t)(g_grnUntil - now) > 0) ...",
    note: "Все интервалы и дедлайны считаются знаковой разностью — корректно при любом переполнении счётчика.",
  },
  {
    id: "FIX 03", title: "Звук без блокирующих delay()",
    was: "tone(...); delay(150); noTone(...); delay(80); // сервер и лазер замирают",
    now: "static const uint16_t q[] = {120,70,120,70,120,70};\nplaySeq(q, 6);   // дальше работает beeperTick()",
    note: "Зуммер — конечный автомат последовательностей вкл/выкл. Веб-сервер, лазер и ридер не замирают даже во время тревожной трели.",
  },
  {
    id: "FIX 04", title: "Антиповтор больше не глушит сервисные карты",
    was: "if (uid4 == lastUid4) return;   // блокировался и сервис",
    now: "uint32_t h = fnv1a(uid.uidByte, uid.size); // весь UID\nif (replayBlocked(h, isService)) return;",
    note: "Хэш FNV-1a берётся со ВСЕГО UID (первые 4 байта одинаковы у целых партий карт), сервисная карта администратора проходит проверку стороной.",
  },
  {
    id: "FIX 05", title: "Два гудка сброса больше не сливаются",
    was: "{140,60,140,60}   // слышен один неразборчивый гудок",
    now: "static const uint16_t q[] = {140, 160, 140, 60};\nplaySeq(q, 4);   // бип — пауза — бип",
    note: "Паттерн сброса разведён паузой 160 мс — два отчётливых сигнала при старте терминала.",
  },
  {
    id: "FIX 06", title: "LiquidCrystal_I2C заменён на hd44780",
    was: "#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);",
    now: "#include <hd44780.h>\n#include <hd44780ioClass/hd44780_I2Cexp.h>\nhd44780_I2Cexp lcd;        // адрес и чип определит сама\nlcd.begin(16, 2); lcd.backlight();  // без lcd.init()!",
    note: "Библиотека сама определяет адрес (0x27/0x3F) и чип расширителя; вызова init() у hd44780 не существует — только begin(). «Молчащие» экраны из коробки исчезли.",
  },
  {
    id: "FIX 07", title: "Зелёная лампа — только после всех проверок",
    was: "verdict(true, ...);        // горел зелёный...\nif (!ok) { red; return; }  // ...хотя доступ закрыт",
    now: "if (!card)        { deny(...); return; }\nif (card->blocked){ deny(...); return; }\nif (p < 0)        { deny(...); return; }\nif (visited(...)) { deny(...); return; }\n// единственный зелёный исход:\ngrnUntil = millis()+5000; regUntil = millis()+20000;",
    note: "verdict(true) вызывается в единственной точке: после базы, блок-листа, расписания и проверки «уже посещал». Ошибка больше не даёт зелёный свет.",
  },
  {
    id: "FIX 08", title: "Поля SSID/пароля: курсор больше не «съедается»",
    was: "<input type=\"text\">  + перерисовка формы при каждом опросе состояния",
    now: '<input autocomplete="off" autocorrect="off"\n  autocapitalize="off" spellcheck="false">\n// опрос состояния не трогает активное поле ввода',
    note: "Отключены автозаполнение/автокоррекция/капитализация; JS не перезаписывает поле, пока в нём стоит курсор — буквы больше не стираются.",
  },
  {
    id: "FIX 09", title: "Ethernet W5500 включён в сборку",
    was: "// Ethernet не поддерживался",
    now: "#define T32_ETH 1\nif (cfg.netMode == 1 && !initEthernet()) {\n  cfg.netMode = 0; saveCfg();  // фолбэк на Wi-Fi\n}",
    note: "SPI: SCK18/MISO19/MOSI23, CS=GPIO15. DHCP и статика, переключение из веб-интерфейса; 20 с без линка — авто-возврат на Wi-Fi с сохранением режима.",
  },
  {
    id: "FIX 10", title: "Панель доступна по имени t32.local",
    was: "// адрес панели нужно было искать сканером сети",
    now: 'WiFi.setHostname("t32");\nWiFi.softAPsetHostname("t32");\nMDNS.begin("t32");   // http://t32.local',
    note: "Hostname для STA и точки доступа + mDNS-ответчик: адрес панели одинаков в любой сети.",
  },
  {
    id: "FIX 11", title: "Точка доступа — только с паролем (WPA2)",
    was: "WiFi.softAP(name);   // открытая сеть!",
    now: 'WiFi.softAP(g_apName.c_str(), cfg.apPass.c_str(), 6);\n// LCD в режиме AP:  "AP:T32-XXXX / PASS:talon3232"',
    note: "T32-XXXX никогда не поднимается открытой: WPA2, пароль по умолчанию talon3232, смена в панели (минимум 8 символов), пароль виден администратору на LCD.",
  },
  {
    id: "FIX 12", title: "ID терминалов не пересекаются",
    was: "// оба счётчика с 1: столовая и ресторан выдавали одинаковые ID",
    now: "// столовая: 1, 3, 5, 7 ...\nid = 2 * cnt[0] + 1;\n// ресторан: 2, 4, 6, 8 ...\nid = 2 * cnt[1] + 2;",
    note: "Счётчики независимы (оба стартуют с нуля), номер строится по чётности. Коллизия исключена математически, без общих баз и очередей.",
  },
];

// ---------- скачиваемые документы (генерация на лету) ----------

export function buildWiringHtml(): string {
  let t = "";
  for (const m of WIRING) {
    t += `<h3 style="margin:18px 0 6px;color:${m.color}">${m.module} <small style="color:#888">· ${m.bus}</small></h3>`;
    t += `<table><tr><th>Пин модуля</th><th>ESP32 DevKit V1</th><th>Примечание</th></tr>`;
    for (const r of m.rows) t += `<tr><td>${r.pin}</td><td><b>${r.esp}</b></td><td>${r.note}</td></tr>`;
    t += `</table>`;
  }
  return `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>T-32 v1.7.4 — Схема подключения</title>
<style>body{font:14px/1.55 Arial,sans-serif;max-width:900px;margin:24px auto;padding:0 16px;color:#1c2733}
h1{font-size:22px}h2{margin-top:26px;border-bottom:2px solid #ffb454;padding-bottom:4px}
table{border-collapse:collapse;width:100%;font-size:13.5px;margin-top:6px}
th,td{border:1px solid #c4ceda;padding:6px 10px;text-align:left}th{background:#eef3f9}
code{background:#eef3f9;padding:1px 6px;border-radius:4px}
.note{background:#fff7e8;border-left:4px solid #ffb454;padding:10px 14px;margin:12px 0}</style></head><body>
<h1>T-32 v1.7.4 — Схема подключения</h1>
<p>ESP32 DevKit V1 · MFRC522 · W5500 · LCD 1602 I2C · DS3231 · лазерный контроль · лампы и зуммер.
Одинакова для терминалов «Столовая» и «Ресторан»; на ресепшн лазер и лампы (кроме зелёной) можно не ставить — прошивка сама отключит.</p>
<h2>Шины</h2>
<div class="note"><b>SPI (общая)</b>: SCK <code>GPIO18</code>, MISO <code>GPIO19</code>, MOSI <code>GPIO23</code>; CS ридера <code>GPIO5</code>, CS W5500 <code>GPIO15</code>.<br>
<b>I2C (общая)</b>: SDA <code>GPIO21</code>, SCL <code>GPIO22</code> — LCD 1602 и DS3231 на одной шине.<br>
<b>Питание</b>: MFRC522 и W5500 — строго 3V3; LCD, лазер и фотоприёмник — VIN (5V); DS3231 — 3V3.</div>
${t}
<h2>Порядок проверки после сборки</h2>
<ol><li>Монитор порта 115200: строка «Терминал запущен…».</li>
<li>LCD показывает страницы: дата/время → сеть/IP (или AP и пароль) → роль и период.</li>
<li>Поднесите карту — UID появляется в журнале панели (вкладка «Обзор»).</li>
<li>Перекройте лазерный луч — оранжевая лампа и тревога (только для ролей 1/2).</li></ol>
</body></html>`;
}

export function buildManualTxt(): string {
  let s = "T-32 v1.7.4 — ИНСТРУКЦИЯ ПО ВНЕДРЕНИЮ\r\n";
  s += "=".repeat(70) + "\r\n\r\n";
  GUIDE.forEach((g, i) => {
    s += `${i + 1}. ${g.title}\r\n${"-".repeat(70)}\r\n${g.text}\r\n`;
    if (g.code) s += `\r\n${g.code}\r\n`;
    s += "\r\n";
  });
  s += "СХЕМА ПОДКЛЮЧЕНИЯ (кратко)\r\n" + "-".repeat(70) + "\r\n";
  for (const m of WIRING) {
    s += `\n${m.module} (${m.bus}):\r\n`;
    for (const r of m.rows) s += `  ${r.pin}  ->  ${r.esp}${r.note ? "  (" + r.note + ")" : ""}\r\n`;
  }
  s += "\r\nПАРОЛИ ПО УМОЛЧАНИЮ\r\n" + "-".repeat(70) + "\r\n";
  s += "  Веб-панель администратора : t3232\r\n  Точка доступа T32-XXXX    : talon3232 (WPA2)\r\n  Ключ записи карт MIFARE   : FF FF FF FF FF FF (заводской)\r\n";
  return s;
}

export function buildBomCsv(): string {
  let s = "\uFEFFРабочее место;Комплектующее;Кол-во;Примечание\r\n";
  for (const g of BOM) for (const it of g.items)
    s += `"${g.title}";"${it.name}";"${it.qty}";"${it.note}"\r\n`;
  return s;
}
