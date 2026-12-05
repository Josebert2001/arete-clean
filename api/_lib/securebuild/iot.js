// SecureBuild — static checks over IoT firmware SOURCE (Arduino / ESP32 /
// ESP8266, ESP-IDF, MicroPython). Never firmware binaries: the archive reader
// skips .bin files, and nothing here executes or flashes anything.
//
// Conservative heuristics over text. A found credential is masked exactly
// like the secrets scan masks it and is never stored or logged whole.
// Generic keys (AWS, private keys, Google, …) are already caught by
// secrets.js, which runs over the same files; this file adds what is
// specific to devices.

import { maskSecret } from './secrets.js';

const FW_EXT = /\.(ino|pde|c|cc|cpp|cxx|h|hh|hpp)$/i;
const MPY_HINT = /\bimport\s+(?:network|machine|umqtt|urequests)\b|\bfrom\s+(?:machine|umqtt(?:\.\w+)?|network)\s+import\b/;
const SDKCONFIG = /(^|\/)sdkconfig(\.defaults(\.[\w-]+)?)?$/i;
const PROJECT_HINT = /(^|\/)(platformio\.ini|sdkconfig(\.defaults)?|idf_component\.yml|library\.properties|boot\.py)$|\.ino$/i;
const DEVICE_HEADER = /#include\s*[<"](?:WiFi|ESP8266WiFi|WiFiClientSecure|PubSubClient|ArduinoOTA|esp_wifi|esp_mqtt|mqtt_client|esp_https_ota|Arduino|BlynkSimpleEsp\w*)\.h[>"]/;
// Vendored libraries' examples and tests are full of placeholder credentials.
const SKIP_PATH = /(^|\/)(examples?|tests?|test|spec|docs?|\.pio|managed_components|components\/[^/]+\/examples?)\//i;

const PLACEHOLDER = /^(?:|\s+|your[\w -]*|my[\w -]*|enter[\w -]*|replace[\w -]*|change[\w -]*|insert[\w -]*|todo|xxx+|\*+|\.+|<[^>]*>|\$\{[^}]*\}|password|passwd|pass|pwd|secret|ssid|wifi[\w -]*|token|api[_ -]?key|user(name)?|admin|test|example|none|null|0+|1234|12345)$/i;
const DEFAULT_PAIR = /\.authenticate\s*\(\s*"(admin|root|user|support)"\s*,\s*"(admin|root|password|1234|12345|123456|12345678|default|pass|0000)"\s*\)/i;

const MAX_FINDINGS = 40;

function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) if (text.charCodeAt(i) === 10) line += 1;
  return line;
}

const isPlaceholder = (v) => PLACEHOLDER.test(String(v).trim());

// What a variable / macro name says its value is. Names that hold an
// identifier, address or topic are never secrets.
function kindOfName(name) {
  const n = String(name);
  if (/ssid|host|server|broker_?(url|addr)|url|uri|topic|_id$|^id$|template|name|port|client_?id|device_?id|user(name)?$/i.test(n)) return null;
  if (/mqtt|broker/i.test(n) && /pass|pwd|secret|key|token/i.test(n)) return 'MQTT password';
  if (/blynk|thingspeak|firebase|aws|azure|ubidots|thingsboard|api_?key|apikey|auth|token|secret/i.test(n)) return 'cloud token';
  if (/ota/i.test(n) && /pass|pwd/i.test(n)) return 'OTA password';
  if (/^ap_|softap|setup|hotspot/i.test(n) && /pass|pwd|psk/i.test(n)) return 'setup hotspot password';
  if (/pass|pwd|psk/i.test(n)) return 'Wi-Fi password';
  return null;
}

// Credential-shaped literals: [regex, how to read (name, value) from a match].
const CRED_RULES = [
  // #define WIFI_PASSWORD "…"   #define BLYNK_AUTH_TOKEN "…"
  { re: /#define\s+(\w+)\s+"([^"\n]{1,128})"/g, read: (m) => [m[1], m[2]] },
  // const char* password = "…";   char mqtt_pass[] = "…";   String token = "…";
  { re: /(?:const\s+)?(?:char\s*\*?\s*(?:const\s+)?|String\s+|std::string\s+|static\s+const\s+char\s*\*?\s*)(\w+)\s*(?:\[\s*\d*\s*\])?\s*=\s*"([^"\n]{1,128})"/g, read: (m) => [m[1], m[2]] },
  // Python: WIFI_PASS = "…"
  { re: /^[ \t]*([A-Za-z_]\w*)\s*=\s*['"]([^'"\n]{1,128})['"]/gm, read: (m) => [m[1], m[2]], py: true },
  // Python keyword arguments: ap.config(password="…"), MQTTClient(…, password="…")
  {
    re: /[(,]\s*(\w*(?:pass(?:word)?|psk|pwd|token|key)\w*)\s*=\s*['"]([^'"\n]{1,128})['"]/g,
    read: (m, text) => [/MQTTClient|mqtt/i.test(text.slice(Math.max(0, m.index - 200), m.index)) ? `mqtt_${m[1]}` : m[1], m[2]],
    py: true,
  },
  // sdkconfig: CONFIG_EXAMPLE_WIFI_PASSWORD="…"
  { re: /^(CONFIG_\w*(?:PASSWORD|PASS|PSK|TOKEN|SECRET)\w*)="([^"\n]+)"/gm, read: (m) => [m[1], m[2]] },
  // WiFi.begin("ssid", "password")
  { re: /WiFi\.begin\s*\(\s*"[^"\n]*"\s*,\s*"([^"\n]{1,64})"/g, read: (m) => ['wifi_password', m[1]] },
  // WiFi.softAP("name", "password")
  { re: /WiFi\.softAP\s*\(\s*"[^"\n]*"\s*,\s*"([^"\n]{1,64})"/g, read: (m) => ['softap_password', m[1]] },
  // PubSubClient: client.connect("id", "user", "pass")
  { re: /\.connect\s*\(\s*[^,()\n]+,\s*"[^"\n]+"\s*,\s*"([^"\n]{1,128})"\s*\)/g, read: (m) => ['mqtt_password', m[1]], needs: /PubSubClient|mqtt/i },
  // MicroPython: wlan.connect("ssid", "password")
  { re: /\.connect\s*\(\s*['"][^'"\n]*['"]\s*,\s*['"]([^'"\n]{1,64})['"]\s*\)/g, read: (m) => ['wifi_password', m[1]], py: true, needs: /network\.WLAN/ },
  // ESP-IDF struct init: .password = "…"
  { re: /\.(password|authentication\.password)\s*=\s*"([^"\n]{1,128})"/g, read: (m, text) => [/mqtt/i.test(text) && m[1].includes('authentication') ? 'mqtt_password' : 'wifi_password', m[2]] },
];

const MIN_LEN = { 'Wi-Fi password': 8, 'setup hotspot password': 8, 'MQTT password': 4, 'cloud token': 8, 'OTA password': 4 };

/** Is this upload firmware at all? Only then are .c/.h files read as device code. */
export function isFirmwareProject(files) {
  return files.some((f) => PROJECT_HINT.test(f.path) || (FW_EXT.test(f.path) && DEVICE_HEADER.test(f.text)) || (/\.py$/i.test(f.path) && MPY_HINT.test(f.text)));
}

/**
 * @param {Array<{ path: string, text: string }>} files
 * @returns {Array<{ key, location?, evidence, detail }>}
 */
export function scanIot(files) {
  const all = (Array.isArray(files) ? files : []).filter((f) => f && typeof f.path === 'string' && typeof f.text === 'string');
  if (!isFirmwareProject(all)) return [];
  const live = all.filter((f) => !SKIP_PATH.test(f.path));
  const code = live.filter((f) => FW_EXT.test(f.path) || (/\.py$/i.test(f.path) && MPY_HINT.test(f.text)));
  const findings = [];
  const seen = new Set();
  const push = (dedupe, f) => {
    if (findings.length >= MAX_FINDINGS || seen.has(dedupe)) return;
    seen.add(dedupe);
    findings.push(f);
  };
  const anyText = (re) => live.some((f) => re.test(f.text));

  // ── Hard-coded credentials ────────────────────────────────────────────────
  for (const f of [...code, ...live.filter((x) => SDKCONFIG.test(x.path))]) {
    const isPy = /\.py$/i.test(f.path);
    for (const rule of CRED_RULES) {
      if (rule.py !== undefined && rule.py !== isPy) continue;
      if (rule.needs && !rule.needs.test(f.text)) continue;
      rule.re.lastIndex = 0;
      let m;
      while ((m = rule.re.exec(f.text)) !== null) {
        const [name, value] = rule.read(m, f.text);
        const kind = kindOfName(name);
        if (!kind || isPlaceholder(value) || value.length < (MIN_LEN[kind] ?? 8)) continue;
        const line = lineOf(f.text, m.index);
        push(`cred|${kind}|${f.path}`, {
          key: 'iot.hardcoded_credentials',
          location: `${f.path}:${line}`,
          evidence: `${f.path} line ${line} has a ${kind} written into the firmware source (${maskSecret(value)}). Everyone with the code, or one device and a USB cable, can read it.`,
          detail: { file: f.path, line, kind },
        });
      }
    }
    const d = DEFAULT_PAIR.exec(f.text);
    if (d) {
      const line = lineOf(f.text, d.index);
      push(`default|${f.path}`, {
        key: 'iot.default_credentials',
        location: `${f.path}:${line}`,
        evidence: `${f.path} line ${line} protects the device's web page with the default login "${d[1]}" / "${d[2].slice(0, 1)}•••". Default logins are the first thing botnets try.`,
        detail: { file: f.path, line },
      });
    }
  }

  // ── Transport ─────────────────────────────────────────────────────────────
  const INSECURE_TLS = /\.setInsecure\s*\(\s*\)|skip_cert_common_name_check\s*=\s*true|ssl\.CERT_NONE|cert_reqs\s*=\s*0/;
  const PLAIN_MQTT = /setServer\s*\([^,()\n]+,\s*1883\s*\)|['"]mqtt:\/\/(?!localhost|127\.)|port\s*=\s*1883\b|MQTT_PORT\s+1883\b/;
  const TLS_MQTT = /8883|mqtts:\/\//;
  const PRIVATE_HOST = '(?:localhost|127\\.|10\\.|192\\.168\\.|172\\.(?:1[6-9]|2\\d|3[01])\\.)';
  const PLAIN_HTTP = new RegExp(`(?:\\.begin\\s*\\(\\s*(?:\\w+\\s*,\\s*)?|urequests\\.(?:get|post|put)\\s*\\(\\s*|requests\\.(?:get|post|put)\\s*\\(\\s*|\\.url\\s*=\\s*)["']http://(?!${PRIVATE_HOST})`);
  const usesTlsMqtt = anyText(TLS_MQTT);

  for (const f of code) {
    for (const [key, re, says] of [
      ['iot.tls_not_verified', INSECURE_TLS, 'turns off TLS certificate checks, so anyone can pretend to be your server'],
      ['iot.plaintext_mqtt', usesTlsMqtt ? null : PLAIN_MQTT, 'connects to MQTT without TLS (port 1883), so logins and messages travel in plain text'],
      ['iot.plaintext_http', PLAIN_HTTP, 'sends data over plain http:// to an internet address'],
    ]) {
      if (!re) continue;
      const m = re.exec(f.text);
      if (!m) continue;
      const line = lineOf(f.text, m.index);
      push(`${key}|${f.path}`, { key, location: `${f.path}:${line}`, evidence: `${f.path} line ${line} ${says}.`, detail: { file: f.path, line } });
    }
  }

  // ── Updates ───────────────────────────────────────────────────────────────
  const otaBegin = code.map((f) => ({ f, m: /ArduinoOTA\.begin\s*\(/.exec(f.text) })).find((x) => x.m);
  if (otaBegin && !anyText(/ArduinoOTA\.setPassword(?:Hash)?\s*\(/)) {
    const line = lineOf(otaBegin.f.text, otaBegin.m.index);
    push('ota-pass', {
      key: 'iot.ota_no_password',
      location: `${otaBegin.f.path}:${line}`,
      evidence: `${otaBegin.f.path} line ${line} starts ArduinoOTA and no file sets an OTA password, so anyone on the same network can flash new firmware.`,
      detail: { file: otaBegin.f.path, line },
    });
  }
  // httpUpdate.update(…, "http://…"), an OTA/firmware call given an http:// URL,
  // or any http:// URL to a .bin image.
  const PLAIN_OTA = new RegExp(`(?:httpUpdate|ESPhttpUpdate|HTTPUpdate)\\.update\\s*\\([^)\\n]*["']http://|(?:ota|firmware)\\w*(?:\\.\\w+)*\\s*\\([^)\\n]*["']http://(?!${PRIVATE_HOST})|["']http://(?!${PRIVATE_HOST})[^"'\\s]+\\.bin["']`, 'i');
  for (const f of code) {
    const m = PLAIN_OTA.exec(f.text);
    if (!m) continue;
    const line = lineOf(f.text, m.index);
    push(`ota-http|${f.path}`, {
      key: 'iot.ota_insecure_transport',
      location: `${f.path}:${line}`,
      evidence: `${f.path} line ${line} downloads a firmware update over plain http://, so it can be swapped in transit.`,
      detail: { file: f.path, line },
    });
  }

  // ── Flash protection (ESP-IDF sdkconfig) ──────────────────────────────────
  const sdk = live.find((f) => /(^|\/)sdkconfig$/i.test(f.path)) ?? live.find((f) => SDKCONFIG.test(f.path));
  if (sdk) {
    if (!/^CONFIG_SECURE_FLASH_ENC_ENABLED=y/m.test(sdk.text)) {
      push('flash-enc', {
        key: 'iot.no_flash_encryption',
        location: sdk.path,
        evidence: `${sdk.path} does not enable flash encryption (CONFIG_SECURE_FLASH_ENC_ENABLED). Anyone with a device can read its flash, secrets included. Ignore this if it is a development config and your production build turns it on.`,
        detail: { file: sdk.path },
      });
    }
    if (!/^CONFIG_SECURE_BOOT(?:_V2_ENABLED)?=y/m.test(sdk.text)) {
      push('secure-boot', {
        key: 'iot.no_secure_boot',
        location: sdk.path,
        evidence: `${sdk.path} does not enable secure boot, so the chip will run firmware that you did not sign. Ignore this if it is a development config and your production build turns it on.`,
        detail: { file: sdk.path },
      });
    }
  }

  // ── Secrets printed to the serial console ─────────────────────────────────
  const PRINT_CALL = /(?:Serial\.print(?:ln|f)?|ESP_LOG[EWIDV]|\bprintf|\bprint)\s*\((.*)$/;
  const SECRET_NAME = /\b\w*(?:pass(?:word)?|psk|token|secret)\w*\b/i;
  for (const f of code) {
    const lines = f.text.split('\n');
    const idx = lines.findIndex((l) => {
      const call = PRINT_CALL.exec(l);
      if (!call) return false;
      // Only the arguments outside string literals and comments: "Enter password" is fine.
      const args = call[1].replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '').replace(/\/\/.*$|\/\*.*?\*\/|#.*$/g, '');
      return SECRET_NAME.test(args);
    });
    if (idx < 0) continue;
    push(`logged|${f.path}`, {
      key: 'iot.secret_logged',
      location: `${f.path}:${idx + 1}`,
      evidence: `${f.path} line ${idx + 1} seems to print a password or token to the serial console, where anyone with a USB cable can read it.`,
      detail: { file: f.path, line: idx + 1 },
    });
  }

  return findings;
}
