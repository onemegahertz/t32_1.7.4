// Полный скетч T-32 v1.7.4 для ESP32 DevKit V1 (Arduino Core 3.x)
// Экспортируется как строка для отображения, копирования и скачивания (.ino)

export const SKETCH_NAME = "T32_v174.ino";

export const SKETCH_LIBS = [
  { name: "MFRC522", ver: "1.4.12", author: "miguelbalboa", note: "строго 1.4.12! MFRC522v2 не подходит — там переименован API (ошибка PICC_IsNewCardPresent)" },
  { name: "hd44780", ver: "1.3.x", author: "Bill Perry", note: "LCD 1602 I2C: автоопределение адреса 0x27/0x3F и чипа расширителя" },
  { name: "RTClib", ver: "2.1.x", author: "Adafruit", note: "часы реального времени DS3231" },
  { name: "ArduinoJson", ver: "7.x", author: "Benoit Blanchon", note: "настройки, отчёты, ESP-NOW, Telegram" },
  { name: "Ethernet", ver: "2.0.x", author: "Arduino", note: "встроена в IDE — модуль W5500 (SPI)" },
  { name: "ESP Mail Client", ver: "любая", author: "Mobizt", note: "e-mail через smtp.yandex.ru / smtp.mail.ru (порт 465, SSL). Отправка универсальная: переключатель T32_MAIL_API в начале скетча (0=старая MailClient.sendMail, 1=v3 send, 2=v4 sendMail)" },
];

export const SKETCH = String.raw`/*
 * ============================================================================
 *  T-32  v1.7.4  —  RFID-учёт гостей гостиницы: СТОЛОВАЯ / РЕСТОРАН / РЕСЕПШН
 *  Платформа    : ESP32 DevKit V1 (30 pin) · Arduino Core 3.x (ESP32 by Espressif)
 *  Сборка       : Arduino IDE 2.x, плата "ESP32 Dev Module",
 *                 Partition Scheme: "Default 4MB with spiffs", Flash 4MB QIO
 * ============================================================================
 *  ТРИ РАБОЧИХ МЕСТА (роль задаётся в веб-панели, хранится в памяти терминала):
 *    0 РЕСЕПШН   — выдача карт гостям (нечётные ID -> столовая, чётные -> ресторан)
 *    1 СТОЛОВАЯ  — валидатор прохода + лазерная охрана
 *    2 РЕСТОРАН  — валидатор прохода + лазерная охрана
 *
 *  ЛОГИКА ID (FIX 12): счётчики терминалов независимы, пересечение исключено
 *  математически: столовая выдаёт 2n+1 (1,3,5...), ресторан 2n+2 (2,4,6...).
 *
 *  РАСПИСАНИЕ (редактируется в веб-панели):
 *    завтрак 08:30–11:30 · обед 13:30–15:30 · ужин 18:00–20:00
 *  Гость имеет право ОДНО посещение (столовая ИЛИ ресторан) за период.
 *  Повторная попытка -> красная лампа + звук. Проход без карты (лазер) ->
 *  оранжевая лампа + звук + запись нарушения. После валидации лазер гаснет
 *  на 20 секунд (окно прохода), затем система снова на охране: синяя лампа
 *  медленно мигает.
 *
 *  БИБЛИОТЕКИ (Менеджер библиотек, точные версии — см. инструкцию к проекту):
 *    MFRC522 1.4.12 (miguelbalboa) — ВАЖНО: не "MFRC522v2", там другой API!
 *    hd44780          — LCD 1602 I2C (адрес определит сама, FIX 06)
 *    RTClib           — DS3231
 *    ArduinoJson 7.x
 *    Ethernet 2.0.x   — W5500 (встроена в IDE)
 *    ESP Mail Client    — e-mail (Yandex/Mail.ru, SSL 465); версия любая:
 *                         отправка через макрос T32_MAIL_SEND (см. T32_MAIL_API)
 *  Встроенные: WiFi, WebServer, ESPmDNS, LittleFS, SPI, Wire, esp_now.
 *
 *  ПИНЫ ESP32 DevKit V1:
 *    MFRC522 : SDA(CS)=GPIO5  SCK=18  MOSI=23  MISO=19  RST=GPIO4  (3.3V, GND)
 *    W5500   : CS=GPIO15      SCK=18  MOSI=23  MISO=19  (3.3V, GND)  INT/RST не нужны
 *    LCD+RTC : SDA=GPIO21     SCL=GPIO22  (общая шина I2C)
 *    Лампы   : ЗЕЛ=25 КРАСН=26 ОРАНЖ=27 СИНЯЯ=14  (через 220 Ом на GND)
 *    Зуммер  : GPIO32 (активный, "+") — GND
 *    Лазер   : питание излучателя через ключ GPIO13, датчик DO -> GPIO34
 *
 *  СПИСОК ИСПРАВЛЕНИЙ v1.7.4: FIX 01–12 (см. журнал изменений проекта).
 *  Ключевое: max() убран полностью (FIX 01), все интервалы millis() считаются
 *  знаковой разностью — корректно после переполнения через 49,7 сут (FIX 02),
 *  звук — неблокирующий автомат (FIX 03), антиповтор по FNV-1a всего UID не
 *  глушит сервисные карты (FIX 04), зелёная лампа только после ВСЕХ проверок
 *  в единственной точке (FIX 07), точки доступа только WPA2 (FIX 11).
 * ==========================================================================*/

// ----------------------------- КОНФИГ СБОРКИ -------------------------------
#define T32_ETH   1        // 1 = поддержка Ethernet W5500 (можно собрать без модуля:
                           //     при его отсутствии произойдёт авто-переход на Wi-Fi)
#define T32_MAIL  1        // 1 = e-mail (нужна библиотека "ESP Mail Client").
                           //     Если библиотека не ставится — соберите с 0.
// --- СОВМЕСТИМОСТЬ с разными версиями ESP_Mail_Client (НЕ ТРОГАТЬ без нужды) ---
// Отправка письма в разных версиях библиотеки вызывается по-разному:
//   0 (старая, <=2.x) : MailClient.sendMail(smtp, msg)   <- глобальный объект
//   1 (средняя, 3.x)  : smtp.send(&msg)
//   2 (новая,   4.x)  : smtp.sendMail(&msg)
// По умолчанию 0 — именно в вашей версии у SMTPSession нет методов send/sendMail.
// Если после обновления библиотеки сборка сломается — поменяйте цифру на 1 или 2.
#define T32_MAIL_API 0
#if T32_MAIL
#if T32_MAIL_API == 1
  #define T32_MAIL_SEND() g_smtp.send(&msg)
#elif T32_MAIL_API == 2
  #define T32_MAIL_SEND() g_smtp.sendMail(&msg)
#else
  #define T32_MAIL_SEND() MailClient.sendMail(g_smtp, msg)
#endif
#endif
#define T32_TZ    "MSK-3"  // часовой пояс NTP (исправьте на свой, напр. "EET-2")

#define WINDOW_MS 20000UL  // окно прохода после валидации: лазер выключен, 20 сек

// --------------------------------- ПИНЫ ------------------------------------
#define P_RC_CS    5
#define P_RC_RST   4
#define P_ETH_CS   15
#define P_SDA      21
#define P_SCL      22
#define P_GRN      25
#define P_RED      26
#define P_ORG      27
#define P_BLU      14
#define P_BUZ      32
#define P_LASER    13
#define P_SEN      34      // вход-only: датчик лазера (DO)

// --------------------------------- ВКЛЮЧЕНИЯ --------------------------------
#include <WiFi.h>
#include <WebServer.h>
#include <ESPmDNS.h>
#include <WiFiClientSecure.h>
#include <Wire.h>
#include <SPI.h>
#include <LittleFS.h>
#include <time.h>
#include <vector>
#include <MFRC522.h>
#include <hd44780.h>
#include <hd44780ioClass/hd44780_I2Cexp.h>
#include <RTClib.h>
#include <ArduinoJson.h>
#include <Ethernet.h>
#include <esp_now.h>
#if T32_MAIL
#include <ESP_Mail_Client.h>
#endif

// ------------------------------- ОБЪЕКТЫ ------------------------------------
static MFRC522          mfrc(P_RC_CS, P_RC_RST);
static hd44780_I2Cexp   lcd;          // FIX 06: адрес и чип определит сама
static RTC_DS3231       g_rtc;
static WebServer        srv(80);
#if T32_MAIL
static SMTPSession      g_smtp;
#endif

// ------------------------------- НАСТРОЙКИ ----------------------------------
struct Cfg {
  int    role      = 0;               // 0 ресепшн · 1 столовая · 2 ресторан
  String ssid      = "";
  String pass      = "";
  String apPass    = "talon3232";     // пароль точки доступа, WPA2, мин. 8 (FIX 11)
  String adminPass = "t3232";         // пароль веб-панели администратора
  int    netMode   = 0;               // 0 Wi-Fi · 1 Ethernet
  int    ethDhcp   = 1;
  String ethIp     = "192.168.1.150";
  String ethGw     = "192.168.1.1";
  String ethMask   = "255.255.255.0";
  int    tgEnable  = 0;
  String tgToken   = "";
  String tgChat    = "";
  int    mailEnable= 0;
  String smtpHost  = "smtp.yandex.ru";
  int    smtpPort  = 465;
  String mailLogin = "";
  String mailPass  = "";
  String mailTo    = "";
  int    folderEnable = 0;
  String folderUrl = "";              // сетевая папка: WebDAV PUT (http(s)://nas/reports)
  int    per[3][2] = { {510,690}, {810,930}, {1080,1200} };  // 8:30-11:30,13:30-15:30,18:00-20:00
  String serviceUid = "";             // сервисная (админ) карта — обходит антиповтор
} cfg;

// --------------------------------- ДАННЫЕ -----------------------------------
struct Card  { String uid, name; long id = 0; int place = 0; int blocked = 0; };
struct Visit { long ts = 0; String date, tm, uid, name;
               int place = 0, per = 0, kind = 0; long gid = 0; bool remote = false; };

static std::vector<Card>  g_cards;
static std::vector<Visit> g_vis;
static std::vector<String> g_events;
static uint32_t g_cnt[2] = {0, 0};      // счётчики ID: [0] столовая, [1] ресторан

static const char* ROLE_NAMES[3]  = { "Ресепшн", "Столовая", "Ресторан" };
static const char* ROLE_SHORT[3]  = { "RECEPTION", "CANTEEN", "RESTAURANT" };
static const char* PLACE_NAMES[2] = { "Столовая", "Ресторан" };
static const char* PER_NAMES[3]   = { "Завтрак", "Обед", "Ужин" };
static const char* PER_SHORT[3]   = { "BREAKFAST", "LUNCH", "DINNER" };
static const char* KIND_NAMES[4]  = { "Вход", "Лазер/без карты", "Повторный проход", "Отказ" };

// --------------------------------- СОСТОЯНИЕ --------------------------------
static String   g_apName = "T32-0000";
static String   g_token;
static bool     g_lcdOk = false, g_rtcOk = false;
static uint32_t g_grnUntil = 0, g_redUntil = 0, g_orgUntil = 0, g_regUntil = 0;
static uint32_t g_tLamp = 0, g_tLaser = 0, g_tLcd = 0, g_tSlow = 0, g_rfidLast = 0;
static uint32_t g_lastUidMs = 0, g_wifiLast = 0, g_ethLast = 0, g_linkLost = 0;
static uint32_t g_ntpLast = 0, g_lastTrip = 0, g_laserCalStart = 0;
static String   g_lastUid;
static int      g_laserBase = -1;
static String   g_lcdA, g_lcdB, g_lcdShownA = "?", g_lcdShownB = "?";
static uint32_t g_lcdUntil = 0, g_lcdLast = 0;
static long     g_tgOff = 0;
static uint32_t g_tgLast = 0;
static uint8_t  g_nowCh = 0;
static uint8_t  g_bcast[6] = {0xFF,0xFF,0xFF,0xFF,0xFF,0xFF};
static volatile int g_nowLen = 0;
static char     g_nowBuf[256];

// ---- опережающие объявления (секции файла ссылаются друг на друга) ----
static int  curPeriodIdx(int mins);
static void addVisit(Visit v);
static void lcdMsg(const String& a, const String& b, uint32_t ms);

// -------------------- ЗВУК: неблокирующий автомат (FIX 03) -------------------
static const uint16_t SND_OK[]    = {110, 60, 110, 60, 170, 60};             // 6
static const uint16_t SND_DENY[]  = {170, 70, 170, 70, 170, 70};             // 6
static const uint16_t SND_ALARM[] = {330, 140, 330, 140, 330, 140, 330, 140};// 8
static const uint16_t SND_RESET[] = {140, 160, 140, 60};                     // 4 (FIX 05)
static const uint16_t SND_ISSUE[] = {100, 50, 100, 50, 100, 50, 100, 50};    // 8
static const uint16_t* bSeq = nullptr;
static int      bLen = 0, bIdx = 0;
static bool     bOn = false;
static uint32_t bNext = 0;

static void playSeq(const uint16_t* q, int n) {
  bSeq = q; bLen = n; bIdx = 1; bOn = true;
  digitalWrite(P_BUZ, HIGH);
  bNext = millis() + q[0];
}
static void beeperTick() {
  if (!bSeq) return;
  const uint32_t now = millis();
  if ((int32_t)(now - bNext) < 0) return;               // FIX 02: знаковая разность
  if (bOn) {
    bOn = false; digitalWrite(P_BUZ, LOW);
    if (bIdx >= bLen) { bSeq = nullptr; return; }
    bNext = now + bSeq[bIdx]; bIdx++;
  } else {
    bOn = true; digitalWrite(P_BUZ, HIGH);
    bNext = now + bSeq[bIdx];
  }
}

// ------------------------------ УТИЛИТЫ ---------------------------------------
static uint32_t fnv1a(const byte* d, int n) {          // FIX 04: хэш ВСЕГО UID
  uint32_t h = 2166136261u;
  for (int i = 0; i < n; i++) { h ^= d[i]; h *= 16777619u; }
  return h;
}
static uint32_t g_replayHash = 0, g_replayMs = 0;
static bool replayBlocked(uint32_t h, bool service) {  // FIX 04: сервис обходит
  const uint32_t now = millis();
  bool blocked = (!service) && (h == g_replayHash) &&
                 ((int32_t)(now - g_replayMs) < 2500);
  g_replayHash = h; g_replayMs = now;
  return blocked;
}
static String uidToStr(const byte* b, int n) {
  String s; char t[4];
  for (int i = 0; i < n; i++) { snprintf(t, 4, "%02X", b[i]); s += t; if (i < n - 1) s += " "; }
  return s;
}
static String cut(const String& s, int n) { return s.length() > (size_t)n ? s.substring(0, n) : s; }
static String fmt2(int v) { char b[4]; snprintf(b, 4, "%02d", v); return String(b); }
static String minsToStr(int m) { return fmt2(m / 60) + ":" + fmt2(m % 60); }
static int    strToMins(const String& s) {
  int h = s.substring(0, 2).toInt(); int m = s.substring(3, 5).toInt();
  if (h < 0 || h > 23 || m < 0 || m > 59) return -1;
  return h * 60 + m;
}
static DateTime getTime() {
  if (g_rtcOk) return g_rtc.now();
  return DateTime((uint32_t)time(nullptr));
}
static String dateStr(const DateTime& t) {
  char b[12]; snprintf(b, 12, "%04d-%02d-%02d", t.year(), t.month(), t.day()); return String(b);
}
static String timeStr(const DateTime& t) {
  char b[10]; snprintf(b, 10, "%02d:%02d:%02d", t.hour(), t.minute(), t.second()); return String(b);
}
static String js_str(JsonDocument& d, const char* k, const String& def) {
  if (d[k].isNull()) return def;
  return d[k].as<String>();
}
static long js_long(JsonDocument& d, const char* k, long def) {
  if (d[k].isNull()) return def;
  return d[k].as<long>();
}
static String csvEsc(const String& s) {
  if (s.indexOf(';') >= 0 || s.indexOf('"') >= 0) {
    String q = s; q.replace("\"", "\"\""); return "\"" + q + "\"";
  }
  return s;
}
static void evLog(const String& s) {
  DateTime t = getTime();
  String line = "[" + timeStr(t) + "] " + s;
  Serial.println(line);
  g_events.insert(g_events.begin(), line);
  if (g_events.size() > 40) g_events.pop_back();
}

// --------------------------- ФАЙЛОВАЯ СИСТЕМА ---------------------------------
static String readFile(const char* path) {
  if (!LittleFS.exists(path)) return String();
  File f = LittleFS.open(path, "r");
  if (!f) return String();
  String s = f.readString();
  f.close();
  return s;
}
static void writeFile(const char* path, const String& s) {
  File f = LittleFS.open(path, "w");
  if (f) { f.print(s); f.close(); }
}
static void saveCfg() {
  JsonDocument d;
  d["role"] = cfg.role; d["ssid"] = cfg.ssid; d["pass"] = cfg.pass;
  d["apPass"] = cfg.apPass; d["adminPass"] = cfg.adminPass;
  d["netMode"] = cfg.netMode; d["ethDhcp"] = cfg.ethDhcp;
  d["ethIp"] = cfg.ethIp; d["ethGw"] = cfg.ethGw; d["ethMask"] = cfg.ethMask;
  d["tgEnable"] = cfg.tgEnable; d["tgToken"] = cfg.tgToken; d["tgChat"] = cfg.tgChat;
  d["mailEnable"] = cfg.mailEnable; d["smtpHost"] = cfg.smtpHost; d["smtpPort"] = cfg.smtpPort;
  d["mailLogin"] = cfg.mailLogin; d["mailPass"] = cfg.mailPass; d["mailTo"] = cfg.mailTo;
  d["folderEnable"] = cfg.folderEnable; d["folderUrl"] = cfg.folderUrl;
  d["serviceUid"] = cfg.serviceUid;
  JsonArray pa = d["per"].to<JsonArray>();
  for (int i = 0; i < 3; i++) {
    JsonArray r = pa.add<JsonArray>();
    r.add(cfg.per[i][0]); r.add(cfg.per[i][1]);
  }
  String out; serializeJson(d, out);
  writeFile("/cfg.json", out);
}
static void loadCfg() {
  String s = readFile("/cfg.json");
  if (!s.length()) { saveCfg(); return; }
  JsonDocument d;
  if (deserializeJson(d, s)) return;
  cfg.role       = (int)js_long(d, "role", cfg.role);
  if (cfg.role < 0 || cfg.role > 2) cfg.role = 0;
  cfg.ssid       = js_str(d, "ssid", cfg.ssid);
  cfg.pass       = js_str(d, "pass", cfg.pass);
  cfg.apPass     = js_str(d, "apPass", cfg.apPass);
  cfg.adminPass  = js_str(d, "adminPass", cfg.adminPass);
  if (cfg.apPass.length() < 8) cfg.apPass = "talon3232";
  if (!cfg.adminPass.length()) cfg.adminPass = "t3232";
  cfg.netMode    = (int)js_long(d, "netMode", 0);
  cfg.ethDhcp    = (int)js_long(d, "ethDhcp", 1);
  cfg.ethIp      = js_str(d, "ethIp", cfg.ethIp);
  cfg.ethGw      = js_str(d, "ethGw", cfg.ethGw);
  cfg.ethMask    = js_str(d, "ethMask", cfg.ethMask);
  cfg.tgEnable   = (int)js_long(d, "tgEnable", 0);
  cfg.tgToken    = js_str(d, "tgToken", "");
  cfg.tgChat     = js_str(d, "tgChat", "");
  cfg.mailEnable = (int)js_long(d, "mailEnable", 0);
  cfg.smtpHost   = js_str(d, "smtpHost", cfg.smtpHost);
  cfg.smtpPort   = (int)js_long(d, "smtpPort", 465);
  cfg.mailLogin  = js_str(d, "mailLogin", "");
  cfg.mailPass   = js_str(d, "mailPass", "");
  cfg.mailTo     = js_str(d, "mailTo", "");
  cfg.folderEnable = (int)js_long(d, "folderEnable", 0);
  cfg.folderUrl  = js_str(d, "folderUrl", "");
  cfg.serviceUid = js_str(d, "serviceUid", "");
  JsonArray pa = d["per"];
  if (pa.size() == 3) {
    for (int i = 0; i < 3; i++) {
      JsonArray r = pa[i];
      if (r.size() == 2) {
        int a = r[0].as<int>(), b = r[1].as<int>();
        if (a >= 0 && b > a && b <= 1440) { cfg.per[i][0] = a; cfg.per[i][1] = b; }
      }
    }
  }
}
static void saveCards() {
  JsonDocument d;
  JsonArray a = d["cards"].to<JsonArray>();
  for (size_t i = 0; i < g_cards.size(); i++) {
    JsonObject o = a.add<JsonObject>();
    o["uid"] = g_cards[i].uid; o["id"] = g_cards[i].id;
    o["name"] = g_cards[i].name; o["place"] = g_cards[i].place;
    o["blocked"] = g_cards[i].blocked;
  }
  String out; serializeJson(d, out);
  writeFile("/cards.json", out);
}
static void loadCards() {
  String s = readFile("/cards.json");
  if (!s.length()) return;
  JsonDocument d;
  if (deserializeJson(d, s)) return;
  for (JsonObject o : d["cards"].as<JsonArray>()) {
    Card c;
    c.uid = o["uid"].as<String>(); c.id = o["id"].as<long>();
    c.name = o["name"].as<String>(); c.place = o["place"].as<int>();
    c.blocked = o["blocked"].as<int>();
    if (c.uid.length()) g_cards.push_back(c);
  }
}
static void saveCnt() {
  JsonDocument d; d["c0"] = g_cnt[0]; d["c1"] = g_cnt[1];
  String out; serializeJson(d, out);
  writeFile("/cnt.json", out);
}
static void loadCnt() {
  String s = readFile("/cnt.json");
  if (!s.length()) return;
  JsonDocument d;
  if (deserializeJson(d, s)) return;
  g_cnt[0] = (uint32_t)js_long(d, "c0", 0);
  g_cnt[1] = (uint32_t)js_long(d, "c1", 0);
}
static void persistVisit(const Visit& v) {
  JsonDocument d;
  d["ts"] = v.ts; d["dt"] = v.date; d["tm"] = v.tm; d["pl"] = v.place;
  d["id"] = v.gid; d["uid"] = v.uid; d["nm"] = v.name; d["k"] = v.kind; d["per"] = v.per;
  String s; serializeJson(d, s);
  File f = LittleFS.open(v.remote ? "/rem.jsonl" : "/own.jsonl", "a");
  if (f) { f.println(s); f.close(); }
}
static void loadVisits(bool remote) {
  String s = readFile(remote ? "/rem.jsonl" : "/own.jsonl");
  if (!s.length()) return;
  int start = 0;
  while (start < (int)s.length()) {
    int nl = s.indexOf('\n', start);
    if (nl < 0) nl = s.length();
    String line = s.substring(start, nl); start = nl + 1;
    if (line.length() < 4) continue;
    JsonDocument d;
    if (deserializeJson(d, line)) continue;
    Visit v;
    v.remote = remote; v.ts = d["ts"].as<long>();
    v.date = d["dt"].as<String>(); v.tm = d["tm"].as<String>();
    v.place = d["pl"].as<int>(); v.gid = d["id"].as<long>();
    v.uid = d["uid"].as<String>(); v.name = d["nm"].as<String>();
    v.kind = d["k"].as<int>(); v.per = d["per"].as<int>();
    if (v.ts) g_vis.push_back(v);
  }
}
static void rotateIfNeeded(bool remote) {
  const char* p = remote ? "/rem.jsonl" : "/own.jsonl";
  File f = LittleFS.open(p, "r");
  if (!f) return;
  size_t sz = f.size(); f.close();
  if (sz < 350000) return;
  String keep; int n = 0;
  for (int i = (int)g_vis.size() - 1; i >= 0 && n < 1500; i--) {
    if (g_vis[i].remote != remote) continue;
    JsonDocument d;
    d["ts"] = g_vis[i].ts; d["dt"] = g_vis[i].date; d["tm"] = g_vis[i].tm;
    d["pl"] = g_vis[i].place; d["id"] = g_vis[i].gid; d["uid"] = g_vis[i].uid;
    d["nm"] = g_vis[i].name; d["k"] = g_vis[i].kind; d["per"] = g_vis[i].per;
    String s; serializeJson(d, s);
    keep = s + "\n" + keep; n++;
  }
  writeFile(p, keep);
}

// ----------------------------- ЛАМПЫ / ЛАЗЕР ----------------------------------
static void lampTick() {
  const uint32_t now = millis();
  digitalWrite(P_GRN, ((int32_t)(g_grnUntil - now) > 0) ? HIGH : LOW);
  digitalWrite(P_RED, ((int32_t)(g_redUntil - now) > 0) ? HIGH : LOW);
  digitalWrite(P_ORG, ((int32_t)(g_orgUntil - now) > 0) ? HIGH : LOW);
  bool win = g_regUntil && ((int32_t)(g_regUntil - now) > 0);   // FIX 02
  bool blue = win ? false : ((now / 1000) % 2 == 0);            // охрана: медленное мигание
  digitalWrite(P_BLU, blue ? HIGH : LOW);
}
static void tripAlarm() {
  g_orgUntil = millis() + 5000;
  playSeq(SND_ALARM, 8);
  lcdMsg("ALARM", "NO CARD / LASER", 4500);
  DateTime t = getTime();
  int p = curPeriodIdx(t.hour() * 60 + t.minute());
  Visit v; v.ts = t.unixtime(); v.date = dateStr(t); v.tm = timeStr(t);
  v.place = (cfg.role == 2) ? 1 : 0; v.per = p; v.kind = 1; v.gid = 0;
  v.uid = "-"; v.name = "Без карты";
  addVisit(v);
  evLog("ЛАЗЕР: пересечение луча без валидации (" + String(PLACE_NAMES[v.place]) + ")");
}
static void laserTick() {
  if (cfg.role == 0) { digitalWrite(P_LASER, LOW); return; }   // ресепшн: лазера нет
  const uint32_t now = millis();
  bool win = g_regUntil && ((int32_t)(g_regUntil - now) > 0);
  digitalWrite(P_LASER, win ? LOW : HIGH);                     // окно прохода — луч погашен
  if (win) { g_laserBase = -1; g_laserCalStart = 0; return; }  // перекалибровка после окна
  int lvl = digitalRead(P_SEN);
  if (g_laserBase < 0) {                                       // автоопределение нормы
    if (g_laserCalStart == 0) g_laserCalStart = now;
    if ((int32_t)(now - g_laserCalStart) > 2000) g_laserBase = lvl;
    return;
  }
  if (lvl != g_laserBase && (int32_t)(now - g_lastTrip) > 1200) {
    g_lastTrip = now;
    tripAlarm();
  }
}

// --------------------------------- LCD ----------------------------------------
static void lcdMsg(const String& a, const String& b, uint32_t ms) {
  g_lcdA = cut(a, 16); g_lcdB = cut(b, 16);
  g_lcdUntil = millis() + ms;
}
static void lcdTick() {
  if (!g_lcdOk) return;
  const uint32_t now = millis();
  if ((int32_t)(now - g_lcdLast) < 400) return;
  g_lcdLast = now;
  String a, b;
  if (g_lcdUntil && (int32_t)(g_lcdUntil - now) > 0) { a = g_lcdA; b = g_lcdB; }
  else {
    DateTime t = getTime();
    int page = (int)((now / 3000) % 3);
    if (page == 0) {
      a = "DATE " + dateStr(t).substring(2);
      b = "TIME " + timeStr(t);
    } else if (page == 1) {
      if (WiFi.status() == WL_CONNECTED) {
        a = "NET " + cut(cfg.ssid, 12);
        b = "IP:" + WiFi.localIP().toString();
      } else {
        a = "AP:" + g_apName;                       // FIX 11: точка доступа видна на LCD
        b = "PASS:" + cut(cfg.apPass, 11);
      }
    } else {
      a = cut(String(ROLE_SHORT[cfg.role]) + (cfg.netMode == 1 ? " ETH" : " WIFI"), 16);
      int p = curPeriodIdx(t.hour() * 60 + t.minute());
      b = (p < 0) ? String("OFF-SCHEDULE") : cut(String(PER_SHORT[p]) + " <" + minsToStr(cfg.per[p][1]), 16);
    }
  }
  if (a != g_lcdShownA || b != g_lcdShownB) {
    g_lcdShownA = a; g_lcdShownB = b;
    lcd.clear(); lcd.setCursor(0, 0); lcd.print(a);
    lcd.setCursor(0, 1); lcd.print(b);
  }
}

// ------------------------------- РАСПИСАНИЕ ------------------------------------
static int curPeriodIdx(int mins) {
  for (int i = 0; i < 3; i++)
    if (mins >= cfg.per[i][0] && mins < cfg.per[i][1]) return i;
  return -1;
}
static bool visitedInPeriod(long gid, int per, const String& date) {
  for (size_t i = 0; i < g_vis.size(); i++) {
    const Visit& v = g_vis[i];
    if (v.kind == 0 && v.gid == gid && v.per == per && v.date == date) return true;
  }
  return false;
}
static int countRange(const String& d1, const String& d2, int place, int kind) {
  int n = 0;
  for (size_t i = 0; i < g_vis.size(); i++) {
    const Visit& v = g_vis[i];
    if (v.kind != kind) continue;
    if (v.date < d1 || v.date > d2) continue;
    if (place >= 0 && v.place != place) continue;
    n++;
  }
  return n;
}

// ------------------------------- ОТЧЁТЫ -----------------------------------------
static String termName(bool remote) {
  int r = cfg.role; int other = (r == 1) ? 2 : 1;
  return String(remote ? ROLE_NAMES[other] : ROLE_NAMES[r]);
}
static String buildCsv(const String& d1, const String& d2) {
  String s = "\xEF\xBB\xBF";   // BOM для Excel
  s += "Дата;Время;Место;Номер гостя;Имя;UID;Событие;Терминал\r\n";
  for (size_t i = 0; i < g_vis.size(); i++) {
    const Visit& v = g_vis[i];
    if (v.date < d1 || v.date > d2) continue;
    s += v.date + ";" + v.tm + ";" + String(PLACE_NAMES[v.place]) + ";" +
         String(v.gid) + ";" + csvEsc(v.name) + ";" + v.uid + ";" +
         String(KIND_NAMES[v.kind]) + ";" + termName(v.remote) + "\r\n";
  }
  return s;
}
static String buildTxt(const String& d1, const String& d2) {
  String s = "T-32 v1.7.4  ОТЧЁТ ПО ПОСЕЩЕНИЯМ  " + d1 + " .. " + d2 + "\r\n";
  s += "================================================================\r\n";
  s += "Дата        Время     Место      N    Имя                  Событие\r\n";
  s += "----------------------------------------------------------------\r\n";
  for (size_t i = 0; i < g_vis.size(); i++) {
    const Visit& v = g_vis[i];
    if (v.date < d1 || v.date > d2) continue;
    char line[120];
    String nm = cut(v.name, 18);
    snprintf(line, 120, "%s  %s  %-10s %-4ld %-18s %s\r\n",
             v.date.c_str(), v.tm.c_str(), PLACE_NAMES[v.place], v.gid, nm.c_str(), KIND_NAMES[v.kind]);
    s += line;
  }
  s += "----------------------------------------------------------------\r\n";
  s += "Входов: столовая " + String(countRange(d1, d2, 0, 0)) +
       ", ресторан " + String(countRange(d1, d2, 1, 0)) +
       " | Лазер: " + String(countRange(d1, d2, -1, 1)) +
       " | Повторных: " + String(countRange(d1, d2, -1, 2)) + "\r\n";
  return s;
}
static String buildHtml(const String& d1, const String& d2) {
  String s = "<!DOCTYPE html><html lang='ru'><head><meta charset='utf-8'>";
  s += "<title>T-32 Отчёт " + d1 + " - " + d2 + "</title><style>";
  s += "body{font-family:Arial,sans-serif;margin:24px;color:#1a2330}";
  s += "h1{font-size:20px}table{border-collapse:collapse;width:100%;font-size:13px}";
  s += "th,td{border:1px solid #b8c4d2;padding:6px 9px;text-align:left}";
  s += "th{background:#eef3f9}.k1{color:#c05a00}.k2{color:#b02020}.k3{color:#777}</style></head><body>";
  s += "<h1>T-32 v1.7.4 — отчёт по посещениям</h1><p>Период: <b>" + d1 + " … " + d2 +
       "</b> · сформирован " + dateStr(getTime()) + " " + timeStr(getTime()) + "</p>";
  s += "<p>Входов: столовая <b>" + String(countRange(d1, d2, 0, 0)) +
       "</b>, ресторан <b>" + String(countRange(d1, d2, 1, 0)) +
       "</b> · нарушений (лазер) <b>" + String(countRange(d1, d2, -1, 1)) +
       "</b> · повторных попыток <b>" + String(countRange(d1, d2, -1, 2)) + "</b></p>";
  s += "<table><tr><th>Дата</th><th>Время</th><th>Место</th><th>N гостя</th><th>Имя</th>";
  s += "<th>UID</th><th>Событие</th><th>Терминал</th></tr>";
  for (size_t i = 0; i < g_vis.size(); i++) {
    const Visit& v = g_vis[i];
    if (v.date < d1 || v.date > d2) continue;
    s += "<tr><td>" + v.date + "</td><td>" + v.tm + "</td><td>" + String(PLACE_NAMES[v.place]) +
         "</td><td>" + String(v.gid) + "</td><td>" + v.name + "</td><td>" + v.uid +
         "</td><td class='k" + String(v.kind) + "'>" + String(KIND_NAMES[v.kind]) +
         "</td><td>" + termName(v.remote) + "</td></tr>";
  }
  s += "</table></body></html>";
  return s;
}

// ------------------------------- ESP-NOW: СИНХРОНИЗАЦИЯ --------------------------
static void onEspNowRx(const esp_now_recv_info_t* info, const uint8_t* data, int len) {
  (void)info;   // Core 3.x: новая сигнатура колбэка
  if (len <= 0 || len >= (int)sizeof(g_nowBuf)) return;
  memcpy(g_nowBuf, data, len);
  g_nowBuf[len] = 0;
  g_nowLen = len;
}
static void espNowSetup() {
  if (esp_now_init() != ESP_OK) return;
  esp_now_register_recv_cb(onEspNowRx);
  g_nowCh = WiFi.channel();
  esp_now_peer_info_t p;
  memset(&p, 0, sizeof(p));
  p.channel = g_nowCh ? g_nowCh : 6;
  p.ifidx = WIFI_IF_STA;
  p.encrypt = false;
  memcpy(p.peer_addr, g_bcast, 6);
  esp_now_del_peer(g_bcast);
  esp_now_add_peer(&p);
}
static void broadcastVisit(const Visit& v) {
  JsonDocument d;
  d["t"] = 1; d["ts"] = v.ts; d["id"] = v.gid; d["pl"] = v.place;
  d["k"] = v.kind; d["per"] = v.per; d["dt"] = v.date; d["tm"] = v.tm;
  d["nm"] = v.name; d["uid"] = v.uid;
  String s; serializeJson(d, s);
  if (s.length() + 1 < sizeof(g_nowBuf))
    esp_now_send(g_bcast, (const uint8_t*)s.c_str(), s.length() + 1);
}
static void espNowPoll() {
  if (g_nowLen <= 0) return;
  char tmp[256];
  int n = g_nowLen; g_nowLen = 0;
  memcpy(tmp, g_nowBuf, n + 1);
  JsonDocument d;
  if (deserializeJson(d, tmp)) return;
  if ((d["t"] | 0) != 1) return;
  long ts = d["ts"] | 0L; long id = d["id"] | 0L;
  for (size_t i = 0; i < g_vis.size(); i++)
    if (g_vis[i].remote && g_vis[i].ts == ts && g_vis[i].gid == id) return;  // дубль
  Visit v;
  v.remote = true; v.ts = ts; v.gid = id;
  v.place = d["pl"] | 0; v.kind = d["k"] | 0; v.per = d["per"] | 0;
  v.date = js_str(d, "dt", ""); v.tm = js_str(d, "tm", "");
  v.name = js_str(d, "nm", ""); v.uid = js_str(d, "uid", "");
  g_vis.push_back(v);
  persistVisit(v);
  rotateIfNeeded(true);
  evLog("Синхронизация: " + String(KIND_NAMES[v.kind]) + " — " +
        String(PLACE_NAMES[v.place]) + " #" + String(v.gid) + " (соседний терминал)");
}
static void addVisit(Visit v) {
  g_vis.push_back(v);
  persistVisit(v);
  rotateIfNeeded(false);
  if (!v.remote && (v.kind == 0 || v.kind == 1)) broadcastVisit(v);
}

// ------------------------------- TELEGRAM ---------------------------------------
static String tgCall(const String& method, const String& ctype, const String& body) {
  WiFiClientSecure cl;
  cl.setInsecure();
  cl.setTimeout(6);
  if (!cl.connect("api.telegram.org", 443)) return String();
  String req = "POST /bot" + cfg.tgToken + "/" + method + " HTTP/1.1\r\n";
  req += "Host: api.telegram.org\r\n";
  req += "Content-Type: " + ctype + "\r\n";
  req += "Content-Length: " + String(body.length()) + "\r\n";
  req += "Connection: close\r\n\r\n";
  req += body;
  cl.print(req);
  String resp; uint32_t t0 = millis();
  while (cl.connected() || cl.available()) {
    if (cl.available()) {
      resp += (char)cl.read();
      if (resp.length() > 24000) break;
    }
    if ((int32_t)(millis() - t0) > 7000) break;
  }
  int i = resp.indexOf("\r\n\r\n");
  return (i < 0) ? String() : resp.substring(i + 4);
}
static bool tgMsg(const String& text) {
  if (!cfg.tgEnable || cfg.tgToken.length() < 20 || !cfg.tgChat.length()) return false;
  JsonDocument d;
  d["chat_id"] = cfg.tgChat;
  d["text"] = text;
  String body; serializeJson(d, body);
  String r = tgCall("sendMessage", "application/json", body);
  return r.indexOf("\"ok\":true") >= 0;
}
static bool tgDoc(const String& filename, const String& content) {
  if (!cfg.tgEnable || cfg.tgToken.length() < 20 || !cfg.tgChat.length()) return false;
  String b = "--t32b\r\nContent-Disposition: form-data; name=\"chat_id\"\r\n\r\n";
  b += cfg.tgChat + "\r\n";
  b += "--t32b\r\nContent-Disposition: form-data; name=\"document\"; filename=\"" + filename + "\"\r\n";
  b += "Content-Type: text/csv\r\n\r\n";
  b += content + "\r\n--t32b--\r\n";
  String r = tgCall("sendDocument", "multipart/form-data; boundary=t32b", b);
  return r.indexOf("\"ok\":true") >= 0;
}
static void tgPoll() {
  if (!cfg.tgEnable || cfg.tgToken.length() < 20) return;
  const uint32_t now = millis();
  if ((int32_t)(now - g_tgLast) < 4000) return;
  g_tgLast = now;
  WiFiClientSecure cl;
  cl.setInsecure();
  cl.setTimeout(5);
  if (!cl.connect("api.telegram.org", 443)) return;
  String url = "/bot" + cfg.tgToken + "/getUpdates?offset=" + String(g_tgOff) + "&timeout=1";
  cl.print("GET " + url + " HTTP/1.1\r\nHost: api.telegram.org\r\nConnection: close\r\n\r\n");
  String resp; uint32_t t0 = millis();
  while (cl.connected() || cl.available()) {
    if (cl.available()) {
      resp += (char)cl.read();
      if (resp.length() > 24000) break;
    }
    if ((int32_t)(millis() - t0) > 6500) break;
  }
  int i = resp.indexOf("\r\n\r\n");
  if (i < 0) return;
  JsonDocument d;
  if (deserializeJson(d, resp.substring(i + 4))) return;
  // проход 1: сдвигаем offset, чтобы не обрабатывать обновления повторно
  for (JsonObject u : d["result"].as<JsonArray>()) {
    long upd = u["update_id"] | 0L;
    if (upd >= g_tgOff) g_tgOff = upd + 1;
  }
  // проход 2: разбор команд
  JsonArray res = d["result"];
  for (size_t k = 0; k < res.size(); k++) {
    String cmd = res[k]["message"]["text"] | "";
    cmd.trim();
    if (!cmd.length()) continue;
    DateTime t = getTime(); String today = dateStr(t);
    if (cmd == "/stat") {
      tgMsg("T-32 (" + String(ROLE_NAMES[cfg.role]) + ") на " + today + " " + timeStr(t) +
            "\nСтоловая: " + String(countRange(today, today, 0, 0)) +
            "\nРесторан: " + String(countRange(today, today, 1, 0)) +
            "\nЛазер: " + String(countRange(today, today, -1, 1)) +
            "\nПовторные: " + String(countRange(today, today, -1, 2)));
    } else if (cmd == "/report") {
      String csv = buildCsv(today, today);
      tgDoc("T32_" + today + ".csv", csv);
      tgMsg("Отчёт за " + today + " отправлен файлом.");
    } else if (cmd == "/help") {
      tgMsg("Команды T-32:\n/stat — сводка за сегодня\n/report — CSV за сегодня\n/help");
    }
  }
}

// --------------------------------- E-MAIL ----------------------------------------
#if T32_MAIL
static bool sendMail(const String& subj, const String& body) {
  if (!cfg.mailEnable || !cfg.mailLogin.length() || !cfg.mailTo.length()) return false;
  Session_Config scfg;
  scfg.server.host_name = cfg.smtpHost.c_str();
  scfg.server.port = cfg.smtpPort;
  scfg.login.email = cfg.mailLogin.c_str();
  scfg.login.password = cfg.mailPass.c_str();
  SMTP_Message msg;
  msg.sender.name = "T-32 Terminal";
  msg.sender.email = cfg.mailLogin.c_str();
  msg.subject = subj.c_str();
  msg.addRecipient("Admin", cfg.mailTo.c_str());
  msg.text.content = body.c_str();
  msg.text.charSet = "utf-8";
  bool ok = g_smtp.connect(&scfg);
  if (ok) ok = T32_MAIL_SEND();         // версия библиотеки: см. T32_MAIL_API в начале файла
  g_smtp.closeSession();
  return ok;
}
#endif

// ------------------------ СЕТЕВАЯ ПАПКА (WebDAV PUT) -------------------------------
static bool putDo(Client& c, const String& host, const String& path,
                  const String& content, const String& type) {
  String req = "PUT " + path + " HTTP/1.1\r\n";
  req += "Host: " + host + "\r\n";
  req += "Content-Type: " + type + "\r\n";
  req += "Content-Length: " + String(content.length()) + "\r\n";
  req += "Connection: close\r\n\r\n";
  req += content;
  c.print(req);
  String resp; uint32_t t0 = millis();
  while ((c.connected() || c.available()) && (int32_t)(millis() - t0) < 8000) {
    if (c.available()) { resp += (char)c.read(); if (resp.length() > 512) break; }
  }
  int sp = resp.indexOf(' ');
  if (sp < 0) return false;
  int code = resp.substring(sp + 1, sp + 4).toInt();
  return code >= 200 && code < 300;
}
static bool putFolder(const String& filename, const String& content, const String& type) {
  if (!cfg.folderEnable || cfg.folderUrl.length() < 8) return false;
  String url = cfg.folderUrl;
  if (!url.endsWith("/")) url += "/";
  url += filename;
  bool tls = url.startsWith("https://");
  String rest = url.substring(tls ? 8 : 7);
  int sl = rest.indexOf('/');
  String host = (sl < 0) ? rest : rest.substring(0, sl);
  String path = (sl < 0) ? String("/") : rest.substring(sl);
  int port = tls ? 443 : 80;
  int col = host.indexOf(':');
  if (col > 0) { port = host.substring(col + 1).toInt(); host = host.substring(0, col); }
  if (tls) {
    WiFiClientSecure c; c.setInsecure(); c.setTimeout(8);
    if (!c.connect(host.c_str(), port)) return false;
    return putDo(c, host, path, content, type);
  }
  WiFiClient c; c.setTimeout(8);
  if (!c.connect(host.c_str(), port)) return false;
  return putDo(c, host, path, content, type);
}

// --------------------- СОБЫТИЯ: конец периода / конец дня ---------------------------
static void onPeriodEnd(int p, const DateTime& t) {
  String today = dateStr(t);
  int a = countRange(today, today, 0, 0);
  int b = countRange(today, today, 1, 0);
  int lz = countRange(today, today, -1, 1);
  int rp = countRange(today, today, -1, 2);
  String line = "T-32: период \"" + String(PER_NAMES[p]) + "\" завершён. " +
                String(PLACE_NAMES[0]) + ": " + String(a) + ", " +
                String(PLACE_NAMES[1]) + ": " + String(b) +
                ". Нарушения — лазер: " + String(lz) + ", повторных: " + String(rp) + ".";
  evLog(line);
  if (cfg.tgEnable) tgMsg(line);     // одна общая строка в конце периода
}
static void onDayEnd(const String& ds) {
  evLog("Формирование суточного отчёта за " + ds);
  String csv = buildCsv(ds, ds);
  String txt = buildTxt(ds, ds);
  if (cfg.mailEnable) {
#if T32_MAIL
    bool ok = sendMail("T-32: отчёт за " + ds, txt + "\r\n\r\n(CSV-версия доступна в сетевой папке/Telegram)");
    evLog(ok ? "E-mail отправлен: " + cfg.mailTo : "ОШИБКА отправки e-mail");
#endif
  }
  if (cfg.folderEnable) {
    bool ok1 = putFolder("T32_report_" + ds + ".csv", csv, "text/csv");
    bool ok2 = putFolder("T32_report_" + ds + ".txt", txt, "text/plain");
    evLog(ok1 && ok2 ? "Отчёт сохранён в сетевую папку" : "ОШИБКА записи в сетевую папку");
  }
  if (cfg.tgEnable) tgDoc("T32_" + ds + ".csv", csv);
}
static void eventsTick() {
  static int lastP = -99;
  static String lastDay;
  DateTime t = getTime();
  int p = curPeriodIdx(t.hour() * 60 + t.minute());
  if (lastP == -99) lastP = p;
  else if (p != lastP) {
    if (lastP >= 0) onPeriodEnd(lastP, t);
    lastP = p;
  }
  String ds = dateStr(t);
  if (t.hour() == 23 && t.minute() == 55 && lastDay != ds) {
    lastDay = ds;
    onDayEnd(ds);
  }
}

// ------------------------------- RFID-ЛОГИКА -------------------------------------
static Card* findCard(const String& uid) {
  for (size_t i = 0; i < g_cards.size(); i++)
    if (g_cards[i].uid == uid) return &g_cards[i];
  return nullptr;
}
static void deny(const String& l1, const String& l2, int kind, const String& uid, Card* c) {
  g_redUntil = millis() + 4000;                     // FIX 07: только КРАСНЫЙ исход
  playSeq(SND_DENY, 6);
  lcdMsg(l1, l2, 4000);
  DateTime t = getTime();
  Visit v; v.ts = t.unixtime(); v.date = dateStr(t); v.tm = timeStr(t);
  v.place = (cfg.role == 2) ? 1 : 0;
  v.per = curPeriodIdx(t.hour() * 60 + t.minute());
  v.kind = kind; v.gid = c ? c->id : 0; v.uid = uid;
  v.name = c ? c->name : String("Неизвестная");
  addVisit(v);
  evLog("ОТКАЗ (" + String(KIND_NAMES[kind]) + "): UID " + uid +
        (c ? " #" + String(c->id) + " " + c->name : ""));
}
static void verifyFlow(const String& uid) {
  const int placeIdx = (cfg.role == 2) ? 1 : 0;
  Card* c = findCard(uid);
  DateTime t = getTime();
  const int mins = t.hour() * 60 + t.minute();
  // FIX 07: проверки ДО вердикта; зелёный свет — в единственной точке ниже
  if (!c)                    { deny("CARD NOT FOUND", "GET AT RECEPTION", 3, uid, nullptr); return; }
  if (c->blocked)            { deny("CARD BLOCKED", "SEE RECEPTION", 3, uid, c); return; }
  if (c->place != placeIdx)  { deny("WRONG PLACE", c->place == 0 ? "CARD: CANTEEN" : "CARD: RESTAUR", 3, uid, c); return; }
  const int p = curPeriodIdx(mins);
  if (p < 0)                 { deny("OFF SCHEDULE", "SEE HOURS", 3, uid, c); return; }
  if (visitedInPeriod(c->id, p, dateStr(t))) {
    deny("ALREADY VISITED", "1 PLACE / PERIOD", 2, uid, c); return;
  }
  // ---- ЕДИНСТВЕННЫЙ ЗЕЛЁНЫЙ ИСХОД (FIX 07) ----
  g_grnUntil = millis() + 5000;
  g_regUntil = millis() + WINDOW_MS;                // лазер OFF <= 20 c, затем снова охрана
  playSeq(SND_OK, 6);
  lcdMsg("ACCESS GRANTED", cut(c->name, 16), 4000);
  Visit v; v.ts = t.unixtime(); v.date = dateStr(t); v.tm = timeStr(t);
  v.place = placeIdx; v.per = p; v.kind = 0; v.gid = c->id; v.uid = uid; v.name = c->name;
  addVisit(v);
  evLog("ВХОД: #" + String(c->id) + " " + c->name + " -> " + String(PLACE_NAMES[placeIdx]) +
        " (" + String(PER_NAMES[p]) + ")");
}
static bool writeCardId(const String& uid, long id) {
  if (!mfrc.PICC_IsNewCardPresent()) return false;
  if (!mfrc.PICC_ReadCardSerial()) return false;
  if (uidToStr(mfrc.uid.uidByte, mfrc.uid.size) != uid) {
    mfrc.PICC_HaltA(); mfrc.PCD_StopCrypto1(); return false;
  }
  MFRC522::MIFARE_Key key;
  for (byte i = 0; i < 6; i++) key.keyByte[i] = 0xFF;   // заводской ключ новых карт
  if (mfrc.PCD_Authenticate(MFRC522::PICC_CMD_MF_AUTH_KEY_A, 4, &key, &mfrc.uid)
      != MFRC522::STATUS_OK) {
    mfrc.PICC_HaltA(); mfrc.PCD_StopCrypto1(); return false;
  }
  byte blk[16] = {0};
  blk[0] = 'T'; blk[1] = '3'; blk[2] = '2'; blk[3] = 0xA7;
  blk[4] = (id >> 24) & 0xFF; blk[5] = (id >> 16) & 0xFF;
  blk[6] = (id >> 8) & 0xFF;  blk[7] = id & 0xFF;
  byte wr = mfrc.MIFARE_Write(4, blk, 16);
  mfrc.PCD_StopCrypto1();
  mfrc.PICC_HaltA();
  return wr == MFRC522::STATUS_OK;
}
static void rfidTick() {
  const uint32_t now = millis();
  if ((int32_t)(now - g_rfidLast) < 90) return;
  g_rfidLast = now;
  if (!mfrc.PICC_IsNewCardPresent()) return;
  if (!mfrc.PICC_ReadCardSerial()) return;
  String uid = uidToStr(mfrc.uid.uidByte, mfrc.uid.size);
  bool service = cfg.serviceUid.length() > 0 && uid == cfg.serviceUid;
  uint32_t h = fnv1a(mfrc.uid.uidByte, mfrc.uid.size);   // FIX 04: весь UID
  bool rep = replayBlocked(h, service);
  g_lastUid = uid; g_lastUidMs = now;
  if (rep) return;                                       // карту не убирали — пауза
  if (service) {
    mfrc.PICC_HaltA(); mfrc.PCD_StopCrypto1();
    lcdMsg("SERVICE MODE", "ADMIN CARD OK", 3000);
    playSeq(SND_OK, 6);
    evLog("Сервисная карта администратора");
    return;
  }
  if (cfg.role == 0) {
    // ресепшн: карту НЕ останавливаем — потребуется запись при выдаче
    lcdMsg("CARD READ", uid.substring(0, 16), 4000);
    playSeq(SND_OK, 6);
    return;
  }
  mfrc.PICC_HaltA();
  mfrc.PCD_StopCrypto1();
  verifyFlow(uid);
}

// ------------------------------- СЕТИ --------------------------------------------
static String localIp() {
#if T32_ETH
  if (cfg.netMode == 1) return Ethernet.localIP().toString();
#endif
  if (WiFi.status() == WL_CONNECTED) return WiFi.localIP().toString();
  return "192.168.4.1";
}
static void netStart() {
  WiFi.mode(WIFI_AP_STA);
  uint8_t m[6]; WiFi.macAddress(m);
  char ap[16]; snprintf(ap, 16, "T32-%02X%02X", m[4], m[5]);
  g_apName = ap;
  WiFi.softAPsetHostname("t32");                              // FIX 10
  WiFi.softAP(g_apName.c_str(), cfg.apPass.c_str(), 6);       // FIX 11: всегда WPA2
  WiFi.setHostname("t32");
  if (cfg.ssid.length()) WiFi.begin(cfg.ssid.c_str(), cfg.pass.c_str());
  MDNS.begin("t32");                                          // FIX 10: t32.local
  MDNS.addService("http", "tcp", 80);
}
#if T32_ETH
static bool initEthernet() {
  Ethernet.init(P_ETH_CS);
  uint8_t mac[6]; WiFi.macAddress(mac); mac[0] |= 0x02;
  if (cfg.ethDhcp) {
    if (Ethernet.begin(mac) == 0) return false;
  } else {
    IPAddress ip, gw, sn;
    ip.fromString(cfg.ethIp); gw.fromString(cfg.ethGw); sn.fromString(cfg.ethMask);
    Ethernet.begin(mac, ip, gw, gw, sn);
  }
  return true;
}
#endif
static void wifiTick() {
  const uint32_t now = millis();
  if ((int32_t)(now - g_wifiLast) < 10000) return;
  g_wifiLast = now;
  if (cfg.netMode == 0 && cfg.ssid.length() && WiFi.status() != WL_CONNECTED)
    WiFi.begin(cfg.ssid.c_str(), cfg.pass.c_str());           // автопереподключение
  uint8_t ch = WiFi.channel();
  if (ch && ch != g_nowCh) espNowSetup();                     // канал мог смениться
}
static void ethTick() {
#if T32_ETH
  if (cfg.netMode != 1) return;
  const uint32_t now = millis();
  if ((int32_t)(now - g_ethLast) < 5000) return;
  g_ethLast = now;
  if (Ethernet.linkStatus() == LinkON) { g_linkLost = 0; return; }
  if (g_linkLost == 0) { g_linkLost = now; return; }
  if ((int32_t)(now - g_linkLost) > 20000) {                  // FIX 09: фолбэк на Wi-Fi
    g_linkLost = 0;
    cfg.netMode = 0;
    saveCfg();
    if (cfg.ssid.length()) WiFi.begin(cfg.ssid.c_str(), cfg.pass.c_str());
    evLog("Ethernet: линка нет 20 c — переход на Wi-Fi");
  }
#endif
}
static void timeTick() {
  const uint32_t now = millis();
  if ((int32_t)(now - g_ntpLast) < 30000) return;
  g_ntpLast = now;
  time_t t = time(nullptr);
  if (t < 1700000000) return;                                 // NTP ещё не получен
  if (g_rtcOk) {
    DateTime rt = g_rtc.now();
    long diff = (long)t - (long)rt.unixtime();
    if (diff > 15 || diff < -15) {
      g_rtc.adjust(DateTime((uint32_t)t));                    // автосинхронизация RTC
      evLog("DS3231 синхронизирован по NTP");
    }
  }
}

// ------------------------------- ВЕБ-СЕРВЕР ----------------------------------------
static void apiJson(const String& s) {
  srv.send(200, "application/json; charset=utf-8", s);
}
static bool authOk() {
  if (g_token.length() > 8) {
    if (srv.hasHeader("X-T32") && srv.header("X-T32") == g_token) return true;
    if (srv.hasArg("tk") && srv.arg("tk") == g_token) return true;   // для ссылок-отчётов
  }
  return false;
}
static bool needAuth() {
  if (authOk()) return true;
  apiJson("{\"ok\":0,\"err\":\"auth\"}");
  return false;
}
extern const char PANEL_HTML[];
static void webStart() {
  static const char* HDRS[] = { "X-T32" };
  srv.collectHeaders(HDRS, 1);

  srv.on("/", HTTP_GET, []() {
    srv.send_P(200, "text/html; charset=utf-8", PANEL_HTML);
  });
  srv.on("/api/login", HTTP_POST, []() {
    JsonDocument d;
    if (deserializeJson(d, srv.arg("plain"))) { apiJson("{\"ok\":0}"); return; }
    String p = js_str(d, "pass", "");
    if (p.length() && p == cfg.adminPass) {
      g_token = String((uint32_t)random(0x7fffffff), HEX) + String((uint32_t)random(0x7fffffff), HEX);
      apiJson("{\"ok\":1,\"token\":\"" + g_token + "\"}");
    } else apiJson("{\"ok\":0,\"err\":\"badpass\"}");
  });
  srv.on("/api/state", HTTP_GET, []() {
    if (!needAuth()) return;
    DateTime t = getTime();
    String today = dateStr(t);
    JsonDocument j;
    j["role"] = cfg.role; j["roleName"] = String(ROLE_NAMES[cfg.role]);
    j["date"] = today; j["time"] = timeStr(t);
    j["ip"] = localIp();
    j["mode"] = (cfg.netMode == 1) ? String("Ethernet")
              : (WiFi.status() == WL_CONNECTED ? String("WiFi") : String("AP"));
    j["ssid"] = cfg.ssid; j["ap"] = g_apName;
    j["wifiOk"] = WiFi.status() == WL_CONNECTED;
    int p = curPeriodIdx(t.hour() * 60 + t.minute());
    j["period"] = p;
    j["periodName"] = (p < 0) ? String("") : String(PER_NAMES[p]);
    j["periodEnd"] = (p < 0) ? String("") : minsToStr(cfg.per[p][1]);
    // FIX 01: без max(), сравнение ДО вычитания (нет заворота unsigned)
    int32_t regLeft = 0;
    if (g_regUntil > millis()) {
      regLeft = (int32_t)((g_regUntil - millis()) / 1000);
    }
    j["regLeft"] = regLeft;
    j["armed"] = !(regLeft > 0);
    j["lastUid"] = g_lastUid;
    j["lastAgo"] = g_lastUidMs ? (int32_t)((millis() - g_lastUidMs) / 1000) : -1;
    JsonObject cnt = j["cnt"].to<JsonObject>();
    cnt["din"]  = countRange(today, today, 0, 0);
    cnt["rest"] = countRange(today, today, 1, 0);
    cnt["laser"]= countRange(today, today, -1, 1);
    cnt["rep"]  = countRange(today, today, -1, 2);
    cnt["deny"] = countRange(today, today, -1, 3);
    j["cards"] = (int)g_cards.size();
    j["serviceUid"] = cfg.serviceUid;
    j["tgOk"] = cfg.tgEnable; j["mailOk"] = cfg.mailEnable; j["folderOk"] = cfg.folderEnable;
    j["uptime"] = (uint32_t)(millis() / 1000);
    JsonArray ev = j["events"].to<JsonArray>();
    for (size_t i = 0; i < g_events.size() && i < 12; i++) ev.add(g_events[i]);
    String out; serializeJson(j, out);
    apiJson(out);
  });
  srv.on("/api/settings", HTTP_GET, []() {
    if (!needAuth()) return;
    JsonDocument j;
    j["role"] = cfg.role; j["ssid"] = cfg.ssid; j["pass"] = cfg.pass;
    j["apPass"] = cfg.apPass; j["adminPass"] = cfg.adminPass;
    j["netMode"] = cfg.netMode; j["ethDhcp"] = cfg.ethDhcp;
    j["ethIp"] = cfg.ethIp; j["ethGw"] = cfg.ethGw; j["ethMask"] = cfg.ethMask;
    j["tgEnable"] = cfg.tgEnable; j["tgToken"] = cfg.tgToken; j["tgChat"] = cfg.tgChat;
    j["mailEnable"] = cfg.mailEnable; j["smtpHost"] = cfg.smtpHost; j["smtpPort"] = cfg.smtpPort;
    j["mailLogin"] = cfg.mailLogin; j["mailPass"] = cfg.mailPass; j["mailTo"] = cfg.mailTo;
    j["folderEnable"] = cfg.folderEnable; j["folderUrl"] = cfg.folderUrl;
    JsonArray pa = j["per"].to<JsonArray>();
    for (int i = 0; i < 3; i++) {
      JsonObject o = pa.add<JsonObject>();
      o["s"] = minsToStr(cfg.per[i][0]); o["e"] = minsToStr(cfg.per[i][1]);
    }
    String out; serializeJson(j, out);
    apiJson(out);
  });
  srv.on("/api/wifi", HTTP_POST, []() {
    if (!needAuth()) return;
    JsonDocument d;
    if (deserializeJson(d, srv.arg("plain"))) { apiJson("{\"ok\":0}"); return; }
    if (!d["ssid"].isNull()) cfg.ssid = d["ssid"].as<String>();
    if (!d["pass"].isNull()) cfg.pass = d["pass"].as<String>();
    if (!d["apPass"].isNull()) {
      String a = d["apPass"].as<String>();
      if (a.length() >= 8) cfg.apPass = a; else { apiJson("{\"ok\":0,\"err\":\"ap8\"}"); return; }
    }
    if (!d["adminPass"].isNull()) {
      String a = d["adminPass"].as<String>();
      if (a.length() >= 4) cfg.adminPass = a; else { apiJson("{\"ok\":0,\"err\":\"adm4\"}"); return; }
    }
    saveCfg();
    WiFi.softAP(g_apName.c_str(), cfg.apPass.c_str(), 6);
    if (cfg.ssid.length()) WiFi.begin(cfg.ssid.c_str(), cfg.pass.c_str());
    evLog("Сетевые настройки сохранены");
    apiJson("{\"ok\":1}");
  });
  srv.on("/api/net", HTTP_POST, []() {
    if (!needAuth()) return;
    JsonDocument d;
    if (deserializeJson(d, srv.arg("plain"))) { apiJson("{\"ok\":0}"); return; }
    int wantMode = (int)js_long(d, "mode", cfg.netMode);
    cfg.ethDhcp = (int)js_long(d, "dhcp", cfg.ethDhcp);
    cfg.ethIp = js_str(d, "ip", cfg.ethIp);
    cfg.ethGw = js_str(d, "gw", cfg.ethGw);
    cfg.ethMask = js_str(d, "mask", cfg.ethMask);
    bool ok = true;
#if T32_ETH
    if (wantMode == 1) { ok = initEthernet(); if (!ok) wantMode = 0; }
#endif
    cfg.netMode = wantMode;
    saveCfg();
    evLog(ok ? "Режим сети: " + String(cfg.netMode == 1 ? "Ethernet" : "Wi-Fi")
             : "Ethernet не запустился — оставлен Wi-Fi");
    apiJson(ok ? "{\"ok\":1}" : "{\"ok\":0,\"err\":\"eth\"}");
  });
  srv.on("/api/sched", HTTP_POST, []() {
    if (!needAuth()) return;
    JsonDocument d;
    if (deserializeJson(d, srv.arg("plain"))) { apiJson("{\"ok\":0}"); return; }
    static const char* K[3][2] = {{"p0s","p0e"},{"p1s","p1e"},{"p2s","p2e"}};
    for (int i = 0; i < 3; i++) {
      int a = strToMins(js_str(d, K[i][0], ""));
      int b = strToMins(js_str(d, K[i][1], ""));
      if (a < 0 || b < 0 || b <= a) { apiJson("{\"ok\":0,\"err\":\"sched\"}"); return; }
      cfg.per[i][0] = a; cfg.per[i][1] = b;
    }
    saveCfg();
    evLog("Расписание обновлено");
    apiJson("{\"ok\":1}");
  });
  srv.on("/api/tg", HTTP_POST, []() {
    if (!needAuth()) return;
    JsonDocument d;
    if (deserializeJson(d, srv.arg("plain"))) { apiJson("{\"ok\":0}"); return; }
    cfg.tgEnable = (int)js_long(d, "enable", cfg.tgEnable);
    cfg.tgToken = js_str(d, "token", cfg.tgToken);
    cfg.tgChat = js_str(d, "chat", cfg.tgChat);
    saveCfg();
    apiJson("{\"ok\":1}");
  });
  srv.on("/api/mail", HTTP_POST, []() {
    if (!needAuth()) return;
    JsonDocument d;
    if (deserializeJson(d, srv.arg("plain"))) { apiJson("{\"ok\":0}"); return; }
    cfg.mailEnable = (int)js_long(d, "enable", cfg.mailEnable);
    cfg.smtpHost = js_str(d, "host", cfg.smtpHost);
    cfg.smtpPort = (int)js_long(d, "port", cfg.smtpPort);
    cfg.mailLogin = js_str(d, "login", cfg.mailLogin);
    cfg.mailPass = js_str(d, "mpass", cfg.mailPass);
    cfg.mailTo = js_str(d, "to", cfg.mailTo);
    saveCfg();
    apiJson("{\"ok\":1}");
  });
  srv.on("/api/folder", HTTP_POST, []() {
    if (!needAuth()) return;
    JsonDocument d;
    if (deserializeJson(d, srv.arg("plain"))) { apiJson("{\"ok\":0}"); return; }
    cfg.folderEnable = (int)js_long(d, "enable", cfg.folderEnable);
    cfg.folderUrl = js_str(d, "url", cfg.folderUrl);
    saveCfg();
    apiJson("{\"ok\":1}");
  });
  srv.on("/api/role", HTTP_POST, []() {
    if (!needAuth()) return;
    JsonDocument d;
    if (deserializeJson(d, srv.arg("plain"))) { apiJson("{\"ok\":0}"); return; }
    int r = (int)js_long(d, "role", cfg.role);
    if (r >= 0 && r <= 2) { cfg.role = r; saveCfg(); evLog("Роль терминала: " + String(ROLE_NAMES[r])); }
    apiJson("{\"ok\":1}");
  });
  srv.on("/api/rfid/last", HTTP_GET, []() {
    if (!needAuth()) return;
    bool fresh = g_lastUidMs && (int32_t)(millis() - g_lastUidMs) < 20000;
    apiJson(String("{\"ok\":1,\"uid\":\"") + (fresh ? g_lastUid : String("")) +
            "\",\"ago\":" + String(g_lastUidMs ? (int32_t)((millis() - g_lastUidMs) / 1000) : -1) + "}");
  });
  srv.on("/api/card/issue", HTTP_POST, []() {
    if (!needAuth()) return;
    JsonDocument d;
    if (deserializeJson(d, srv.arg("plain"))) { apiJson("{\"ok\":0}"); return; }
    String uid = js_str(d, "uid", "");
    if (!uid.length() && g_lastUid.length() && (int32_t)(millis() - g_lastUidMs) < 20000)
      uid = g_lastUid;
    if (!uid.length()) { apiJson("{\"ok\":0,\"err\":\"nocard\"}"); return; }
    for (size_t i = 0; i < g_cards.size(); i++)
      if (g_cards[i].uid == uid) {
        apiJson("{\"ok\":0,\"err\":\"exists\",\"id\":" + String(g_cards[i].id) + "}"); return;
      }
    int place = (js_long(d, "place", 1) == 2) ? 1 : 0;
    long id = 2 * (long)g_cnt[place] + (place == 0 ? 1 : 2);   // FIX 12: нечёт/чёт
    bool wrote = false;
    for (int tries = 0; tries < 20 && !wrote; tries++) {
      wrote = writeCardId(uid, id);
      if (!wrote) delay(60);
    }
    Card c;
    c.uid = uid; c.id = id; c.name = js_str(d, "name", ""); c.place = place; c.blocked = 0;
    g_cards.push_back(c);
    saveCards();
    g_cnt[place]++;
    saveCnt();
    g_grnUntil = millis() + 4000;
    playSeq(SND_ISSUE, 8);
    lcdMsg("ISSUED ID " + String(id), cut(c.name, 16), 4000);
    evLog("Выдана карта #" + String(id) + " -> " + String(PLACE_NAMES[place]) +
          ", UID " + uid + (wrote ? " (ID записан на карту)" : " (учёт по UID)"));
    apiJson("{\"ok\":1,\"id\":" + String(id) + ",\"wrote\":" + (wrote ? "true" : "false") + "}");
  });
  srv.on("/api/cards", HTTP_GET, []() {
    if (!needAuth()) return;
    JsonDocument j;
    JsonArray a = j["cards"].to<JsonArray>();
    for (size_t i = 0; i < g_cards.size(); i++) {
      JsonObject o = a.add<JsonObject>();
      o["uid"] = g_cards[i].uid; o["id"] = g_cards[i].id;
      o["name"] = g_cards[i].name; o["place"] = g_cards[i].place;
      o["blocked"] = g_cards[i].blocked;
    }
    String out; serializeJson(j, out);
    apiJson(out);
  });
  srv.on("/api/card/block", HTTP_POST, []() {
    if (!needAuth()) return;
    JsonDocument d;
    if (deserializeJson(d, srv.arg("plain"))) { apiJson("{\"ok\":0}"); return; }
    String uid = js_str(d, "uid", "");
    int bl = (int)js_long(d, "blocked", 0);
    for (size_t i = 0; i < g_cards.size(); i++)
      if (g_cards[i].uid == uid) { g_cards[i].blocked = bl; }
    saveCards();
    apiJson("{\"ok\":1}");
  });
  srv.on("/api/card/del", HTTP_POST, []() {
    if (!needAuth()) return;
    JsonDocument d;
    if (deserializeJson(d, srv.arg("plain"))) { apiJson("{\"ok\":0}"); return; }
    String uid = js_str(d, "uid", "");
    for (size_t i = 0; i < g_cards.size(); i++)
      if (g_cards[i].uid == uid) { g_cards.erase(g_cards.begin() + i); break; }
    saveCards();
    apiJson("{\"ok\":1}");
  });
  srv.on("/api/service", HTTP_POST, []() {
    if (!needAuth()) return;
    if (!g_lastUid.length() || (int32_t)(millis() - g_lastUidMs) > 30000) {
      apiJson("{\"ok\":0,\"err\":\"nocard\"}"); return;
    }
    cfg.serviceUid = g_lastUid;
    saveCfg();
    evLog("Сервисная карта администратора: " + cfg.serviceUid);
    apiJson("{\"ok\":1,\"uid\":\"" + cfg.serviceUid + "\"}");
  });
  srv.on("/api/report", HTTP_GET, []() {
    if (!authOk()) { srv.send(401, "text/plain", "auth"); return; }
    String from = srv.hasArg("from") ? srv.arg("from") : dateStr(getTime());
    String to = srv.hasArg("to") ? srv.arg("to") : from;
    String fmt = srv.hasArg("fmt") ? srv.arg("fmt") : "csv";
    String body, type, ext;
    if (fmt == "html") { body = buildHtml(from, to); type = "text/html; charset=utf-8"; ext = "html"; }
    else if (fmt == "txt") { body = buildTxt(from, to); type = "text/plain; charset=utf-8"; ext = "txt"; }
    else { body = buildCsv(from, to); type = "text/csv; charset=utf-8"; ext = "csv"; }
    srv.sendHeader("Content-Disposition", "attachment; filename=T32_" + from + "_" + to + "." + ext);
    srv.send(200, type, body);
  });
  srv.on("/api/mail/now", HTTP_POST, []() {
    if (!needAuth()) return;
    String today = dateStr(getTime());
    bool ok = false;
#if T32_MAIL
    ok = sendMail("T-32: отчёт за " + today, buildTxt(today, today));
#endif
    evLog(ok ? "E-mail (по запросу) отправлен" : "E-mail: ошибка/выключен");
    apiJson(ok ? "{\"ok\":1}" : "{\"ok\":0,\"err\":\"mail\"}");
  });
  srv.on("/api/folder/now", HTTP_POST, []() {
    if (!needAuth()) return;
    String today = dateStr(getTime());
    bool ok = putFolder("T32_report_" + today + ".csv", buildCsv(today, today), "text/csv");
    evLog(ok ? "Отчёт (по запросу) в сетевой папке" : "Сетевая папка: ошибка/выключена");
    apiJson(ok ? "{\"ok\":1}" : "{\"ok\":0,\"err\":\"folder\"}");
  });
  srv.on("/api/tg/test", HTTP_POST, []() {
    if (!needAuth()) return;
    bool ok = tgMsg("T-32: тестовое сообщение — связь работает (" +
                    String(ROLE_NAMES[cfg.role]) + ")");
    apiJson(ok ? "{\"ok\":1}" : "{\"ok\":0,\"err\":\"tg\"}");
  });
  srv.on("/api/reboot", HTTP_POST, []() {
    if (!needAuth()) return;
    apiJson("{\"ok\":1}");
    delay(300);
    ESP.restart();
  });
  srv.onNotFound([]() { srv.send(404, "text/plain", "404"); });
  srv.begin();
}

// ------------------------- ВЕБ-ПАНЕЛЬ (вшивается во flash) ---------------------------
const char PANEL_HTML[] PROGMEM = R"rawliteral(<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>T-32 v1.7.4 — панель администратора</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{background:#0b1017;color:#e8eef6;font:14px/1.5 'Segoe UI',Arial,sans-serif}
.mono{font-family:Consolas,'Courier New',monospace}
header{display:flex;align-items:center;gap:14px;padding:12px 20px;border-bottom:1px solid #1e2a3a;background:#101722;flex-wrap:wrap}
header b{font-size:17px;letter-spacing:.05em}
.chip{font-family:Consolas,monospace;font-size:11px;padding:3px 8px;border:1px solid #2a3a50;border-radius:4px;color:#8ca0b8}
nav{display:flex;gap:6px;padding:10px 20px;border-bottom:1px solid #1e2a3a;background:#0d141d;flex-wrap:wrap}
nav button{background:#16202e;border:1px solid #2a3a50;color:#b9c9dc;padding:7px 13px;border-radius:6px;cursor:pointer;font-size:13px}
nav button.a{background:#3d2c12;border-color:#ffb454;color:#ffb454}
main{padding:18px 20px;max-width:1180px;margin:0 auto}
.grid{display:grid;gap:12px}
.g6{grid-template-columns:repeat(6,1fr)}
.g2{grid-template-columns:1fr 1fr}
.tile{background:#101722;border:1px solid #1e2a3a;border-radius:8px;padding:12px 14px}
.tile .v{font-size:26px;font-weight:700;font-family:Consolas,monospace}
.tile .t{font-size:11px;color:#8ca0b8;text-transform:uppercase;letter-spacing:.06em}
.sec{background:#101722;border:1px solid #1e2a3a;border-radius:8px;padding:16px;margin-bottom:14px}
.sec h3{font-size:13px;color:#ffb454;text-transform:uppercase;letter-spacing:.08em;margin-bottom:12px}
label{display:block;font-size:11px;color:#8ca0b8;text-transform:uppercase;letter-spacing:.05em;margin:8px 0 4px}
input,select{width:100%;background:#0c1219;border:1px solid #2a3a50;color:#e8eef6;border-radius:5px;padding:8px 10px;font:13px Consolas,monospace}
input:focus,select:focus{outline:none;border-color:#ffb454}
.btn{background:#ffb454;color:#17110a;border:none;border-radius:6px;padding:9px 16px;font-weight:700;cursor:pointer;font-size:13px;margin:6px 6px 0 0}
.btn.gh{background:#16202e;color:#e8eef6;border:1px solid #2a3a50;font-weight:400}
table{width:100%;border-collapse:collapse;font-size:12.5px;font-family:Consolas,monospace}
th,td{border:1px solid #1e2a3a;padding:6px 8px;text-align:left}
th{color:#8ca0b8;font-weight:400;text-transform:uppercase;font-size:10.5px;letter-spacing:.05em}
.dot{display:inline-block;width:11px;height:11px;border-radius:50%;background:#223146;margin-right:5px;vertical-align:-1px}
.dot.g.on{background:#43de8b;box-shadow:0 0 9px #43de8b}.dot.r.on{background:#ff5d5d;box-shadow:0 0 9px #ff5d5d}
.dot.o.on{background:#ff9f43;box-shadow:0 0 9px #ff9f43}.dot.b.on{background:#4da6ff;box-shadow:0 0 9px #4da6ff;animation:bl 2s steps(2,start) infinite}
@keyframes bl{50%{opacity:.25}}
#log{background:#0a0f16;border:1px solid #1e2a3a;border-radius:6px;padding:10px;height:170px;overflow:auto;font:12px Consolas,monospace;color:#b9c9dc}
#login{max-width:360px;margin:90px auto;background:#101722;border:1px solid #2a3a50;border-radius:10px;padding:26px}
#login h2{margin-bottom:14px;letter-spacing:.04em}
#toast{position:fixed;right:16px;bottom:16px;background:#173527;border:1px solid #2c6a4a;color:#7fe7b0;padding:11px 16px;border-radius:7px;display:none;font-family:Consolas,monospace;font-size:13px;z-index:50}
.row{display:flex;gap:12px;flex-wrap:wrap}.row>div{flex:1;min-width:220px}
.hid{display:none}
@media(max-width:900px){.g6{grid-template-columns:repeat(3,1fr)}.g2{grid-template-columns:1fr}}
</style></head><body>
<div id="login">
<h2>T-32 <span class="chip">v1.7.4</span></h2>
<p style="color:#8ca0b8;font-size:12.5px;margin-bottom:12px">Вход для администратора. Пароль по умолчанию: <b class="mono">t3232</b></p>
<label>Пароль</label>
<input id="lpass" type="password" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
<button class="btn" style="margin-top:12px;width:100%" onclick="doLogin()">ВОЙТИ</button>
<div id="lerr" style="color:#ff5d5d;font-size:12px;margin-top:8px"></div>
</div>
<div id="app" class="hid">
<header>
<b>T-32 v1.7.4</b>
<span class="chip" id="hRole"></span>
<span class="chip" id="hNet"></span>
<span class="chip" id="hClock"></span>
<span style="flex:1"></span>
<button class="btn gh" onclick="logout()">ВЫХОД</button>
</header>
<nav>
<button id="t-dash" class="a" onclick="tab('dash')">Обзор</button>
<button id="t-cards" onclick="tab('cards')">Карты</button>
<button id="t-sched" onclick="tab('sched')">Расписание</button>
<button id="t-rep" onclick="tab('rep')">Отчёты</button>
<button id="t-net" onclick="tab('net')">Сеть</button>
<button id="t-ntf" onclick="tab('ntf')">Уведомления</button>
<button id="t-sys" onclick="tab('sys')">Система</button>
</nav>
<main>
<div id="s-dash"></div>
<div id="s-cards" class="hid">
<div class="sec"><h3>Выдача карты гостя</h3>
<div class="row">
<div><label>Имя гостя (фамилия)</label>
<input id="cName" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="IVANOV / номер брони"></div>
<div><label>Место (столовая — нечётные ID, ресторан — чётные)</label>
<select id="cPlace"><option value="1">Столовая (ID 1, 3, 5...)</option><option value="2">Ресторан (ID 2, 4, 6...)</option></select></div>
<div><label>UID карты (поднесите карту к ридеру)</label>
<input id="cUid" readonly placeholder="— нажмите ПОЛУЧИТЬ UID —">
<button class="btn gh" onclick="readUid()">ПОЛУЧИТЬ UID</button>
<button class="btn" onclick="issueCard()">ВЫДАТЬ КАРТУ</button>
<div id="cMsg" style="font-size:12px;color:#8ca0b8;margin-top:6px"></div></div>
</div></div>
<div class="sec"><h3>База карт</h3><div id="cardsTbl"></div></div>
</div>
<div id="s-sched" class="hid">
<div class="sec"><h3>Периоды посещения (один проход гостя за период)</h3>
<div class="row">
<div><label>Завтрак: начало</label><input id="p0s" type="time" value="08:30">
<label>Завтрак: конец</label><input id="p0e" type="time" value="11:30"></div>
<div><label>Обед: начало</label><input id="p1s" type="time" value="13:30">
<label>Обед: конец</label><input id="p1e" type="time" value="15:30"></div>
<div><label>Ужин: начало</label><input id="p2s" type="time" value="18:00">
<label>Ужин: конец</label><input id="p2e" type="time" value="20:00"></div>
</div>
<button class="btn" onclick="saveSched()">СОХРАНИТЬ РАСПИСАНИЕ</button></div>
</div>
<div id="s-rep" class="hid">
<div class="sec"><h3>Отчёт по посещениям</h3>
<div class="row">
<div><label>С даты</label><input id="rFrom" type="date"></div>
<div><label>По дату</label><input id="rTo" type="date"></div>
<div><label>Формат</label><select id="rFmt"><option value="csv">CSV (Excel)</option><option value="html">HTML</option><option value="txt">TXT</option></select></div>
</div>
<button class="btn" onclick="dlReport()">СКАЧАТЬ ОТЧЁТ</button>
<button class="btn gh" onclick="api('/api/mail/now','POST',{},toastResp)">ОТПРАВИТЬ E-MAIL</button>
<button class="btn gh" onclick="api('/api/folder/now','POST',{},toastResp)">В СЕТЕВУЮ ПАПКУ</button>
<p style="color:#8ca0b8;font-size:12px;margin-top:10px">В конце каждого периода бот Telegram присылает итог одной строкой; в 23:55 суточный отчёт уходит на e-mail и в сетевую папку (если включены).</p>
</div></div>
<div id="s-net" class="hid">
<div class="sec"><h3>Wi-Fi и точка доступа</h3>
<div class="row">
<div><label>Имя сети (SSID)</label>
<input id="wSsid" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></div>
<div><label>Пароль Wi-Fi</label>
<input id="wPass" type="password" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></div>
</div>
<div class="row">
<div><label>Пароль точки доступа T32-XXXX (WPA2, мин. 8 симв.)</label>
<input id="wAp" type="password" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></div>
<div><label>Пароль администратора веб-панели (мин. 4)</label>
<input id="wAdm" type="password" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></div>
</div>
<button class="btn" onclick="saveWifi()">СОХРАНИТЬ</button>
<p style="color:#8ca0b8;font-size:12px;margin-top:8px">При потере Wi-Fi терминал автоматически переподключается; если сети нет — поднимает точку доступа WPA2 (имя и пароль видны на LCD).</p>
</div>
<div class="sec"><h3>Ethernet W5500</h3>
<div class="row">
<div><label>Режим подключения</label>
<select id="nMode"><option value="0">Wi-Fi</option><option value="1">Ethernet (W5500)</option></select></div>
<div><label>Настройки IP</label>
<select id="nDhcp"><option value="1">DHCP (автоматически)</option><option value="0">Статический IP</option></select></div>
</div>
<div class="row">
<div><label>IP (статика)</label><input id="nIp" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></div>
<div><label>Шлюз</label><input id="nGw" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></div>
<div><label>Маска</label><input id="nMask" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></div>
</div>
<button class="btn" onclick="saveNet()">ПРИМЕНИТЬ РЕЖИМ</button>
<p style="color:#8ca0b8;font-size:12px;margin-top:8px">Если Ethernet не запустился или линк пропадал более 20 с — автоматический возврат на Wi-Fi.</p>
</div></div>
<div id="s-ntf" class="hid">
<div class="sec"><h3>Telegram-бот</h3>
<div class="row">
<div><label>Токен бота (от @BotFather)</label>
<input id="tgTok" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></div>
<div><label>Chat ID администратора</label>
<input id="tgChat" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></div>
<div><label>Включено</label><select id="tgEn"><option value="1">Да</option><option value="0">Нет</option></select></div>
</div>
<button class="btn" onclick="saveTg()">СОХРАНИТЬ</button>
<button class="btn gh" onclick="api('/api/tg/test','POST',{},toastResp)">ТЕСТ</button>
<p style="color:#8ca0b8;font-size:12px;margin-top:8px">Команды бота: /stat — сводка, /report — CSV за сегодня. В конце периода — итог одной строкой.</p>
</div>
<div class="sec"><h3>E-mail (Yandex / Mail.ru, SSL 465)</h3>
<div class="row">
<div><label>SMTP-сервер</label>
<select id="mHost"><option value="smtp.yandex.ru">smtp.yandex.ru</option><option value="smtp.mail.ru">smtp.mail.ru</option></select></div>
<div><label>Порт</label><input id="mPort" value="465" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></div>
<div><label>Включено</label><select id="mEn"><option value="1">Да</option><option value="0">Нет</option></select></div>
</div>
<div class="row">
<div><label>Логин (адрес ящика)</label><input id="mLogin" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></div>
<div><label>Пароль ящика / томен приложения</label><input id="mPass" type="password" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></div>
<div><label>Кому (адрес администратора)</label><input id="mTo" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></div>
</div>
<button class="btn" onclick="saveMail()">СОХРАНИТЬ</button>
</div></div>
<div id="s-sys" class="hid">
<div class="sec"><h3>Роль терминала</h3>
<select id="sysRole"><option value="0">Ресепшн (выдача карт)</option><option value="1">Столовая (валидатор)</option><option value="2">Ресторан (валидатор)</option></select>
<button class="btn" onclick="saveRole()">СОХРАНИТЬ РОЛЬ</button></div>
<div class="sec"><h3>Сервисная карта администратора</h3>
<p style="color:#8ca0b8;font-size:12.5px;margin-bottom:8px">Поднесите карту к ридеру и нажмите — она будет обходить антиповтор (сервисные проверки в любое время).</p>
<button class="btn gh" onclick="setService()">НАЗНАЧИТЬ ПОСЛЕДНЮЮ КАРТУ</button>
<span id="svcUid" class="chip" style="margin-left:8px"></span></div>
<div class="sec"><h3>Сетевая папка (WebDAV PUT)</h3>
<div class="row">
<div><label>URL папки, напр. http://nas.local:5005/reports или https://dav.mail.ru/... </label>
<input id="fUrl" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></div>
<div><label>Включено</label><select id="fEn"><option value="1">Да</option><option value="0">Нет</option></select></div>
</div>
<button class="btn" onclick="saveFolder()">СОХРАНИТЬ</button></div>
<div class="sec"><h3>Управление</h3>
<button class="btn gh" onclick="api('/api/reboot','POST',{},function(){toast('Перезапуск терминала...')})">ПЕРЕЗАПУСК ТЕРМИНАЛА</button></div>
</div>
</main>
</div>
<div id="toast"></div>
<script>
var T=localStorage.getItem('t32tok')||'';
function api(p,m,body,cb){var x=new XMLHttpRequest();x.open(m||'GET',p,true);
x.setRequestHeader('Content-Type','application/json');
if(T)x.setRequestHeader('X-T32',T);
x.onreadystatechange=function(){if(x.readyState===4){var r=null;try{r=JSON.parse(x.responseText);}catch(e){}if(cb)cb(r);}};
x.send(body?JSON.stringify(body):null);}
function toast(s,err){var t=document.getElementById('toast');t.textContent=s;
t.style.background=err?'#351c1f':'#173527';t.style.borderColor=err?'#7a3a41':'#2c6a4a';
t.style.color=err?'#ff9d9d':'#7fe7b0';t.style.display='block';
clearTimeout(t._h);t._h=setTimeout(function(){t.style.display='none';},3500);}
function toastResp(r){if(r&&r.ok)toast('Выполнено');else toast('Ошибка: '+(r&&r.err?r.err:'нет ответа'),true);}
function doLogin(){var p=document.getElementById('lpass').value;
api('/api/login','POST',{pass:p},function(r){
if(r&&r.ok){T=r.token;localStorage.setItem('t32tok',T);boot();}
else document.getElementById('lerr').textContent='Неверный пароль';});}
function logout(){T='';localStorage.removeItem('t32tok');location.reload();}
function tab(n){var names=['dash','cards','sched','rep','net','ntf','sys'];
for(var i=0;i<names.length;i++){var s=document.getElementById('s-'+names[i]);
var b=document.getElementById('t-'+names[i]);
if(names[i]===n){s.className='';b.className='a';}else{s.className='hid';b.className='';}}
if(n==='cards')loadCards();}
function boot(){document.getElementById('login').className='hid';
document.getElementById('app').className='';
loadSettings();poll();setInterval(poll,2000);}
function poll(){api('/api/state','GET',null,function(s){if(!s)return;
if(s.err==='auth'){logout();return;}renderDash(s);
document.getElementById('hRole').textContent=s.roleName;
document.getElementById('hNet').textContent=s.mode+' · '+s.ip+(s.ssid?' · '+s.ssid:' · '+s.ap);
document.getElementById('hClock').textContent=s.date+' '+s.time;});}
function dot(c,on){return '<span class="dot '+c+(on?' on':'')+'"></span>';}
function renderDash(s){var c=s.cnt||{};
var h='';
h+='<div class="grid g6">';
h+='<div class="tile"><div class="t">Столовая сегодня</div><div class="v" style="color:#43de8b">'+c.din+'</div></div>';
h+='<div class="tile"><div class="t">Ресторан сегодня</div><div class="v" style="color:#43de8b">'+c.rest+'</div></div>';
h+='<div class="tile"><div class="t">Прошли без карты</div><div class="v" style="color:#ff9f43">'+c.laser+'</div></div>';
h+='<div class="tile"><div class="t">Повторный проход</div><div class="v" style="color:#ff5d5d">'+c.rep+'</div></div>';
h+='<div class="tile"><div class="t">Отказы (прочие)</div><div class="v" style="color:#8ca0b8">'+c.deny+'</div></div>';
h+='<div class="tile"><div class="t">Карт в базе</div><div class="v">'+s.cards+'</div></div>';
h+='</div>';
h+='<div class="sec" style="margin-top:12px"><h3>Статус терминала</h3><div class="row">';
h+='<div><div style="font-size:24px;font-family:Consolas,monospace">'+(s.periodName||'ВНЕ РАСПИСАНИЯ')+(s.periodEnd?' до '+s.periodEnd:'')+'</div>';
h+='<div style="color:#8ca0b8;font-size:12px;margin-top:4px">Окно прохода (лазер выключен): '+(s.regLeft>0?s.regLeft+' c':'—')+' · Охрана: '+(s.armed?'ВКЛ':'окно прохода')+'</div></div>';
h+='<div style="font-size:15px;line-height:2.1">';
h+=dot('g',false)+'ЗЕЛЁНАЯ — вход разрешён<br>';
h+=dot('r',false)+'КРАСНАЯ — вход запрещён<br>';
h+=dot('o',false)+'ОРАНЖЕВАЯ — проход без карты<br>';
h+=dot('b',s.armed)+'СИНЯЯ — система на охране</div>';
h+='<div><label style="margin-top:0">Последняя карта</label><div class="mono" style="font-size:14px">'+(s.lastUid||'—')+'</div>';
h+='<div style="color:#8ca0b8;font-size:12px">'+(s.lastAgo>=0?s.lastAgo+' с назад':'сканирований не было')+'</div></div>';
h+='</div></div>';
h+='<div class="sec"><h3>Журнал событий</h3><div id="log">';
var ev=s.events||[];for(var i=0;i<ev.length;i++)h+=ev[i]+'<br>';
h+='</div></div>';
document.getElementById('s-dash').innerHTML=h;}
function readUid(){api('/api/rfid/last','GET',null,function(r){
if(r&&r.uid){document.getElementById('cUid').value=r.uid;
document.getElementById('cMsg').textContent='UID получен ('+r.ago+' с назад). Не убирайте карту до выдачи.';}
else document.getElementById('cMsg').textContent='Карта не найдена: поднесите её к ридеру и повторите.';});}
function issueCard(){var uid=document.getElementById('cUid').value;
var nm=document.getElementById('cName').value;
var pl=document.getElementById('cPlace').value;
api('/api/card/issue','POST',{uid:uid,name:nm,place:pl},function(r){
var m=document.getElementById('cMsg');
if(r&&r.ok){m.textContent='Карта #'+r.id+' выдана'+(r.wrote?' (ID записан на карту)':' (учёт по UID)')+'.';
document.getElementById('cUid').value='';document.getElementById('cName').value='';loadCards();}
else if(r&&r.err==='exists')m.textContent='Эта карта уже выдана — гость #'+r.id+'.';
else m.textContent='Ошибка: поднесите карту, нажмите ПОЛУЧИТЬ UID и повторите.';});}
function loadCards(){api('/api/cards','GET',null,function(r){if(!r)return;
var h='<table><tr><th>ID</th><th>Место</th><th>Имя</th><th>UID</th><th>Статус</th><th></th></tr>';
var cs=r.cards||[];
for(var i=0;i<cs.length;i++){var c=cs[i];
h+='<tr><td>'+c.id+'</td><td>'+(c.place===0?'Столовая':'Ресторан')+'</td><td>'+c.name+'</td>';
h+='<td>'+c.uid+'</td>';
h+='<td>'+(c.blocked?'<span style="color:#ff5d5d">ЗАБЛОКИРОВАНА</span>':'<span style="color:#43de8b">активна</span>')+'</td>';
h+='<td><button class="btn gh" style="margin:0" onclick="blk(\''+c.uid+'\','+(c.blocked?0:1)+')">'+(c.blocked?'Разблокировать':'Блок')+'</button> ';
h+='<button class="btn gh" style="margin:0" onclick="del(\''+c.uid+'\')">Удалить</button></td></tr>';}
if(!cs.length)h+='<tr><td colspan="6" style="color:#8ca0b8">Карты ещё не выдавались</td></tr>';
h+='</table>';document.getElementById('cardsTbl').innerHTML=h;});}
function blk(uid,b){api('/api/card/block','POST',{uid:uid,blocked:b},function(){loadCards();});}
function del(uid){if(!confirm('Удалить карту '+uid+'?'))return;
api('/api/card/del','POST',{uid:uid},function(){loadCards();});}
function loadSettings(){api('/api/settings','GET',null,function(s){if(!s)return;
setV('wSsid',s.ssid);setV('wPass',s.pass);setV('wAp',s.apPass);setV('wAdm',s.adminPass);
setV('nMode',s.netMode);setV('nDhcp',s.ethDhcp);setV('nIp',s.ethIp);setV('nGw',s.ethGw);setV('nMask',s.ethMask);
setV('tgTok',s.tgToken);setV('tgChat',s.tgChat);setV('tgEn',s.tgEnable);
setV('mHost',s.smtpHost);setV('mPort',s.smtpPort);setV('mEn',s.mailEnable);
setV('mLogin',s.mailLogin);setV('mPass',s.mailPass);setV('mTo',s.mailTo);
setV('fUrl',s.folderUrl);setV('fEn',s.folderEnable);
setV('sysRole',s.role);
var p=s.per||[];
if(p.length===3){setV('p0s',p[0].s);setV('p0e',p[0].e);setV('p1s',p[1].s);setV('p1e',p[1].e);setV('p2s',p[2].s);setV('p2e',p[2].e);}
var el=document.getElementById('svcUid');if(el)el.textContent=s.serviceUid?('Сервисная: '+s.serviceUid):'не назначена';
var d=new Date();var iso=d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);
setV('rFrom',iso);setV('rTo',iso);});}
function setV(id,v){var el=document.getElementById(id);if(!el)return;
if(document.activeElement===el)return;   /* FIX 08: не трогаем поле во время ввода */
el.value=(v===null||v===undefined)?'':v;}
function saveWifi(){api('/api/wifi','POST',{ssid:document.getElementById('wSsid').value,
pass:document.getElementById('wPass').value,apPass:document.getElementById('wAp').value,
adminPass:document.getElementById('wAdm').value},function(r){
if(r&&r.err==='ap8')toast('Пароль точки доступа: минимум 8 символов',true);
else if(r&&r.err==='adm4')toast('Пароль администратора: минимум 4 символа',true);
else toastResp(r);});}
function saveNet(){api('/api/net','POST',{mode:+document.getElementById('nMode').value,
dhcp:+document.getElementById('nDhcp').value,ip:document.getElementById('nIp').value,
gw:document.getElementById('nGw').value,mask:document.getElementById('nMask').value},
function(r){if(r&&r.err==='eth')toast('Ethernet не запустился — остался Wi-Fi',true);else toastResp(r);});}
function saveSched(){api('/api/sched','POST',{p0s:document.getElementById('p0s').value,
p0e:document.getElementById('p0e').value,p1s:document.getElementById('p1s').value,
p1e:document.getElementById('p1e').value,p2s:document.getElementById('p2s').value,
p2e:document.getElementById('p2e').value},function(r){
if(r&&r.err==='sched')toast('Проверьте времена: конец должен быть позже начала',true);
else toastResp(r);});}
function saveTg(){api('/api/tg','POST',{enable:+document.getElementById('tgEn').value,
token:document.getElementById('tgTok').value,chat:document.getElementById('tgChat').value},toastResp);}
function saveMail(){api('/api/mail','POST',{enable:+document.getElementById('mEn').value,
host:document.getElementById('mHost').value,port:+document.getElementById('mPort').value,
login:document.getElementById('mLogin').value,mpass:document.getElementById('mPass').value,
to:document.getElementById('mTo').value},toastResp);}
function saveFolder(){api('/api/folder','POST',{enable:+document.getElementById('fEn').value,
url:document.getElementById('fUrl').value},toastResp);}
function saveRole(){api('/api/role','POST',{role:+document.getElementById('sysRole').value},toastResp);}
function setService(){api('/api/service','POST',{},function(r){
if(r&&r.ok){toast('Сервисная карта назначена');document.getElementById('svcUid').textContent='Сервисная: '+r.uid;}
else toast('Сначала поднесите карту к ридеру',true);});}
function dlReport(){var f=document.getElementById('rFrom').value;
var t=document.getElementById('rTo').value;
var m=document.getElementById('rFmt').value;
window.location='/api/report?from='+f+'&to='+t+'&fmt='+m+'&tk='+encodeURIComponent(T);}
if(T){api('/api/state','GET',null,function(r){if(r&&r.roleName)boot();else{T='';localStorage.removeItem('t32tok');}});}
document.getElementById('lpass').addEventListener('keydown',function(e){if(e.key==='Enter')doLogin();});
</script></body></html>)rawliteral";

// --------------------------------- SETUP ---------------------------------------
void setup() {
  Serial.begin(115200);
  pinMode(P_GRN, OUTPUT); pinMode(P_RED, OUTPUT);
  pinMode(P_ORG, OUTPUT); pinMode(P_BLU, OUTPUT);
  pinMode(P_BUZ, OUTPUT); pinMode(P_LASER, OUTPUT);
  pinMode(P_SEN, INPUT);                    // GPIO34 — вход без подтяжки
  digitalWrite(P_LASER, LOW);

  if (!LittleFS.begin(true)) Serial.println("LittleFS: форматирование...");
  loadCfg(); loadCards(); loadCnt();
  loadVisits(false); loadVisits(true);

  Wire.begin(P_SDA, P_SCL);
  // FIX 06: hd44780 — без lcd.init(), адрес 0x27/0x3F определит сама
  if (lcd.begin(16, 2)) { g_lcdOk = false; Serial.println("LCD: не найден"); }
  else { g_lcdOk = true; lcd.backlight(); }
  lcdMsg("T-32 v1.7.4", "BOOTING...", 1800);

  g_rtcOk = g_rtc.begin();
  if (g_rtcOk && g_rtc.lostPower())
    g_rtc.adjust(DateTime(F(__DATE__), F(__TIME__)));   // первый запуск без батарейки
  configTzTime(T32_TZ, "pool.ntp.org", "ru.pool.ntp.org", "time.cloudflare.com");

  SPI.begin();                                // SCK18 MISO19 MOSI23 (общая шина с W5500)
  mfrc.PCD_Init();
  mfrc.PCD_SetAntennaGain(mfrc.RxGain_max);

  netStart();
#if T32_ETH
  if (cfg.netMode == 1 && !initEthernet()) {  // FIX 09: модуля нет/ошибка -> Wi-Fi
    cfg.netMode = 0; saveCfg();
  }
#endif
  espNowSetup();
  webStart();

  lcdMsg("T-32 READY", String(ROLE_SHORT[cfg.role]), 2200);
  playSeq(SND_RESET, 4);                      // FIX 05: два раздельных гудка
  evLog("Терминал запущен: " + String(ROLE_NAMES[cfg.role]) +
        " · панель http://t32.local (или " + localIp() + ")");
}

// --------------------------------- LOOP ----------------------------------------
void loop() {
  srv.handleClient();
  const uint32_t now = millis();
  beeperTick();                               // звук не блокирует ничего (FIX 03)
  if ((int32_t)(now - g_tLamp) >= 100)  { g_tLamp = now;  lampTick(); }
  if ((int32_t)(now - g_tLaser) >= 60)  { g_tLaser = now; laserTick(); }
  if ((int32_t)(now - g_tLcd) >= 200)   { g_tLcd = now;   lcdTick(); }
  if ((int32_t)(now - g_tSlow) >= 250)  {
    g_tSlow = now;
    wifiTick(); ethTick(); timeTick(); tgPoll(); eventsTick();
  }
  rfidTick();                                 // внутри свой гейт 90 мс
  espNowPoll();
}
`;
