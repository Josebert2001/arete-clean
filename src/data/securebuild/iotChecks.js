// SecureBuild IoT checks — for builders shipping ESP32/ESP8266, Arduino and
// MicroPython devices. Each item: what to check, why in plain English, the
// standard it comes from, and (where it is a code problem) WRONG and RIGHT
// firmware in Arduino (ESP32), ESP-IDF and MicroPython. The scanner's iot.*
// findings (findings.js) reuse the RIGHT examples as their fixes.
//
// Sources: ETSI EN 303 645 (consumer IoT baseline — provision numbers in
// `ref`) and the OWASP IoT Top 10 (2018). Check them when you change an item.
//
// `key`s are stored in sb_checklist_answers (checklist 'iot') — add new ones,
// never rename. Example secrets are placeholders.

import { checklistScore, checklistGaps } from './checklistScore.js';

const ARDUINO = 'Arduino (ESP32)';
const IDF = 'ESP-IDF';
const MPY = 'MicroPython';

export const IOT_ITEMS = [
  {
    key: 'iot-no-default-passwords',
    weight: 3,
    title: 'No shared or default passwords',
    ref: 'ETSI EN 303 645 5.1 · OWASP IoT I1',
    question: 'Does every device get its own password or setup code — no "admin/admin", no setup hotspot password that is the same on every unit?',
    explain: 'A password printed in the manual or baked into every unit is a password for every customer\'s device. Botnets like Mirai took over hundreds of thousands of cameras and routers with a short list of default logins. Generate a unique secret per device at manufacture (print it on the label) or make the owner set one at first use.',
    examples: [
      {
        label: ARDUINO,
        lang: 'cpp',
        wrong: `WiFi.softAP("SmartPlug-Setup", "12345678");   // same on every unit
server.on("/", []() {
  if (!server.authenticate("admin", "admin")) return server.requestAuthentication();
  server.send(200, "text/html", page);
});`,
        right: `#include <Preferences.h>
Preferences prefs;

// The factory writes a unique password into NVS (and prints it on the label).
prefs.begin("device", true);
String setupPass = prefs.getString("setup_pass", "");
String adminPass = prefs.getString("admin_pass", "");
prefs.end();
if (setupPass.length() < 12) { /* refuse to start setup mode */ }

WiFi.softAP(("SmartPlug-" + deviceIdSuffix()).c_str(), setupPass.c_str());
server.on("/", [adminPass]() {
  if (!server.authenticate("owner", adminPass.c_str())) return server.requestAuthentication();
  server.send(200, "text/html", page);
});`,
      },
      {
        label: IDF,
        lang: 'c',
        wrong: `wifi_config_t ap = {
    .ap = { .ssid = "SmartPlug-Setup", .password = "12345678",
            .authmode = WIFI_AUTH_WPA2_PSK, .max_connection = 1 },
};`,
        right: `// Unique per device: provisioned at the factory into NVS.
char pass[64] = {0};
size_t len = sizeof(pass);
nvs_handle_t h;
ESP_ERROR_CHECK(nvs_open("device", NVS_READONLY, &h));
ESP_ERROR_CHECK(nvs_get_str(h, "setup_pass", pass, &len));
nvs_close(h);

wifi_config_t ap = { .ap = { .authmode = WIFI_AUTH_WPA2_PSK, .max_connection = 1 } };
strlcpy((char *)ap.ap.password, pass, sizeof(ap.ap.password));
// Better still: use wifi_prov_mgr with a per-device proof-of-possession code.`,
      },
      {
        label: MPY,
        lang: 'python',
        wrong: `ap = network.WLAN(network.AP_IF)
ap.config(essid="SmartPlug-Setup", password="12345678")
ADMIN_USER, ADMIN_PASS = "admin", "admin"`,
        right: `# device_secrets.json is written per unit at the factory and is never
# committed to git (add it to .gitignore).
import json
with open("device_secrets.json") as f:
    secrets = json.load(f)

ap = network.WLAN(network.AP_IF)
ap.config(essid="SmartPlug-" + device_suffix(), password=secrets["setup_pass"])`,
      },
    ],
  },
  {
    key: 'iot-no-hardcoded-secrets',
    weight: 3,
    title: 'Wi-Fi, MQTT and cloud credentials are not in the firmware source',
    ref: 'ETSI EN 303 645 5.4 · OWASP IoT I1, I7',
    question: 'Are Wi-Fi passwords, MQTT logins and cloud tokens (Blynk, ThingSpeak, AWS IoT, Firebase) provisioned at setup and stored on the device — never typed into the source code?',
    explain: 'A secret in the source ends up in git, in every firmware image, and in every device. Anyone with one unit and a USB cable can read the flash and pull it out, then use your MQTT broker or cloud account as you. Provision secrets at setup (Wi-Fi provisioning, a factory step) and keep them in NVS / a file on the device that is not in git.',
    examples: [
      {
        label: ARDUINO,
        lang: 'cpp',
        wrong: `const char* ssid = "OfficeWiFi";
const char* password = "SuperSecret2024";
#define BLYNK_AUTH_TOKEN "aB3dE5fG7hJ9kL1mN3pQ5rS7tU9vW1xY"
mqtt.connect("plug-01", "admin", "brokerPassword1");`,
        right: `#include <WiFiManager.h>   // captive-portal provisioning
#include <Preferences.h>

WiFiManager wm;
wm.autoConnect(setupSsid.c_str(), setupPass.c_str());   // owner enters Wi-Fi once

Preferences prefs;                     // per-device secrets, written at provisioning
prefs.begin("cloud", true);
String mqttUser = prefs.getString("mqtt_user", "");
String mqttPass = prefs.getString("mqtt_pass", "");
prefs.end();
mqtt.connect(deviceId.c_str(), mqttUser.c_str(), mqttPass.c_str());`,
      },
      {
        label: IDF,
        lang: 'c',
        wrong: `#define WIFI_PASS "SuperSecret2024"
// sdkconfig: CONFIG_EXAMPLE_WIFI_PASSWORD="SuperSecret2024"
esp_mqtt_client_config_t cfg = {
    .broker.address.uri = "mqtts://broker.example.com",
    .credentials = { .username = "admin",
                     .authentication.password = "brokerPassword1" },
};`,
        right: `// Wi-Fi: wifi_prov_mgr (BLE or SoftAP provisioning) stores credentials in NVS.
// MQTT: per-device credentials written into an encrypted NVS partition.
char user[64], pass[128];
size_t ul = sizeof(user), pl = sizeof(pass);
nvs_handle_t h;
ESP_ERROR_CHECK(nvs_open("cloud", NVS_READONLY, &h));
ESP_ERROR_CHECK(nvs_get_str(h, "mqtt_user", user, &ul));
ESP_ERROR_CHECK(nvs_get_str(h, "mqtt_pass", pass, &pl));
nvs_close(h);
esp_mqtt_client_config_t cfg = {
    .broker.address.uri = "mqtts://broker.example.com",
    .credentials = { .username = user, .authentication.password = pass },
};`,
      },
      {
        label: MPY,
        lang: 'python',
        wrong: `wlan.connect("OfficeWiFi", "SuperSecret2024")
client = MQTTClient("plug-01", "broker.example.com",
                    user="admin", password="brokerPassword1")`,
        right: `# secrets.json lives on the device only; .gitignore lists it.
import json
with open("secrets.json") as f:
    s = json.load(f)
wlan.connect(s["wifi_ssid"], s["wifi_pass"])
client = MQTTClient(s["device_id"], s["mqtt_host"],
                    user=s["mqtt_user"], password=s["mqtt_pass"])`,
      },
    ],
  },
  {
    key: 'iot-encrypted-transport',
    weight: 3,
    title: 'The device talks to the cloud over TLS and checks the certificate',
    ref: 'ETSI EN 303 645 5.5 · OWASP IoT I7',
    question: 'Does the device use MQTTS (port 8883) or HTTPS for everything it sends, and verify the server\'s certificate — no setInsecure(), no plain http:// or port 1883 to the internet?',
    explain: 'Plain MQTT and HTTP can be read and changed by anyone on the same network or along the route — including the passwords in the MQTT CONNECT packet. TLS without certificate checks (setInsecure) encrypts the traffic but lets anyone pretend to be your server and send the device commands or fake firmware.',
    examples: [
      {
        label: ARDUINO,
        lang: 'cpp',
        wrong: `WiFiClientSecure net;
net.setInsecure();                          // accepts ANY certificate
PubSubClient mqtt(net);
mqtt.setServer("broker.example.com", 8883);

HTTPClient http;
http.begin("http://api.example.com/readings");   // plain text`,
        right: `extern const char ROOT_CA[];               // your broker's CA, in PEM
WiFiClientSecure net;
net.setCACert(ROOT_CA);                    // verify the server
PubSubClient mqtt(net);
mqtt.setServer("broker.example.com", 8883);

HTTPClient http;
WiFiClientSecure tls;
tls.setCACert(ROOT_CA);
http.begin(tls, "https://api.example.com/readings");`,
      },
      {
        label: IDF,
        lang: 'c',
        wrong: `esp_mqtt_client_config_t cfg = {
    .broker.address.uri = "mqtt://broker.example.com:1883",
};
esp_http_client_config_t http = {
    .url = "https://api.example.com/readings",
    .skip_cert_common_name_check = true,
};`,
        right: `#include "esp_crt_bundle.h"
esp_mqtt_client_config_t cfg = {
    .broker.address.uri = "mqtts://broker.example.com:8883",
    .broker.verification.crt_bundle_attach = esp_crt_bundle_attach,
};
esp_http_client_config_t http = {
    .url = "https://api.example.com/readings",
    .crt_bundle_attach = esp_crt_bundle_attach,   // verify against trusted CAs
};`,
      },
      {
        label: MPY,
        lang: 'python',
        wrong: `client = MQTTClient("plug-01", "broker.example.com", port=1883)
urequests.post("http://api.example.com/readings", json=data)`,
        right: `# MicroPython 1.23+: verify the broker with your CA certificate.
import ssl
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
ctx.verify_mode = ssl.CERT_REQUIRED
with open("ca.der", "rb") as f:
    ctx.load_verify_locations(cadata=f.read())
client = MQTTClient("plug-01", "broker.example.com", port=8883, ssl=ctx)
# Check your port's docs for HTTPS certificate verification in requests.`,
      },
    ],
  },
  {
    key: 'iot-secure-updates',
    weight: 3,
    title: 'Firmware updates are protected',
    ref: 'ETSI EN 303 645 5.3, 5.7 · OWASP IoT I4',
    question: 'Are over-the-air updates downloaded over HTTPS and checked before they are installed (signed images or secure boot), with network OTA (ArduinoOTA) password-protected or turned off in production?',
    explain: 'An update channel anyone can use is a way to put any code on every device. ArduinoOTA without a password lets anyone on the same Wi-Fi flash the device; an update fetched over plain HTTP can be swapped in transit. Signed images mean the device only installs firmware you built.',
    examples: [
      {
        label: ARDUINO,
        lang: 'cpp',
        wrong: `ArduinoOTA.begin();                          // no password: anyone on the LAN can flash
WiFiClient plain;
httpUpdate.update(plain, "http://updates.example.com/fw.bin");`,
        right: `// Production builds: no ArduinoOTA at all. If you keep it for the bench,
// protect it with a per-device password from NVS.
#ifdef BENCH_BUILD
ArduinoOTA.setPasswordHash(otaPasswordMd5FromNvs().c_str());
ArduinoOTA.begin();
#endif

WiFiClientSecure tls;
tls.setCACert(ROOT_CA);
httpUpdate.update(tls, "https://updates.example.com/fw.bin");
// Pair with ESP32 Secure Boot / signed images so a wrong image is refused.`,
      },
      {
        label: IDF,
        lang: 'c',
        wrong: `esp_http_client_config_t http = { .url = "http://updates.example.com/fw.bin" };
esp_https_ota_config_t ota = { .http_config = &http };
esp_https_ota(&ota);`,
        right: `// sdkconfig: CONFIG_SECURE_BOOT=y (Secure Boot v2) or
// CONFIG_SECURE_SIGNED_APPS_NO_SECURE_BOOT=y, so unsigned images are rejected.
esp_http_client_config_t http = {
    .url = "https://updates.example.com/fw.bin",
    .crt_bundle_attach = esp_crt_bundle_attach,
};
esp_https_ota_config_t ota = { .http_config = &http };
ESP_ERROR_CHECK(esp_https_ota(&ota));`,
      },
      {
        label: MPY,
        lang: 'python',
        wrong: `r = urequests.get("http://updates.example.com/main.py")
open("main.py", "w").write(r.text)        # runs whatever came back
machine.reset()`,
        right: `# Fetch over TLS, check a signature made with your offline key
# before replacing anything, and keep the old file to roll back.
data = fetch_tls("https://updates.example.com/main.py")
sig = fetch_tls("https://updates.example.com/main.py.sig")
if not verify_signature(data, sig, PUBLIC_KEY):
    raise RuntimeError("update rejected: bad signature")
install_with_rollback("main.py", data)`,
      },
    ],
  },
  {
    key: 'iot-flash-protection',
    weight: 2,
    title: 'Production units protect their flash',
    ref: 'ETSI EN 303 645 5.4 · OWASP IoT I10',
    question: 'On production units, is flash encryption (and secure boot) turned on — or readout protection on your chip — so someone holding a device cannot copy its firmware and secrets?',
    explain: 'Without flash encryption, anyone with the device and a USB-serial adapter can dump the whole flash in a minute — Wi-Fi passwords, tokens and your firmware with it. ESP32 has flash encryption and secure boot built in; STM32 has readout protection (RDP). Turn them on for units you ship, and test the release process first, because some settings cannot be undone.',
    examples: [
      {
        label: IDF,
        lang: 'text',
        wrong: `# sdkconfig (production build)
# CONFIG_SECURE_FLASH_ENC_ENABLED is not set
# CONFIG_SECURE_BOOT is not set`,
        right: `# sdkconfig (production build) — read Espressif's security guide first:
# Release mode burns eFuses and cannot be undone.
CONFIG_SECURE_BOOT=y
CONFIG_SECURE_BOOT_V2_ENABLED=y
CONFIG_SECURE_FLASH_ENC_ENABLED=y
CONFIG_SECURE_FLASH_ENCRYPTION_MODE_RELEASE=y
CONFIG_NVS_ENCRYPTION=y`,
      },
    ],
  },
  {
    key: 'iot-debug-closed',
    weight: 2,
    title: 'Debug ports and debug code are off in production',
    ref: 'ETSI EN 303 645 5.6 · OWASP IoT I10',
    question: 'On units you ship, are JTAG/SWD disabled, serial consoles silent about secrets, and test commands or debug web pages removed?',
    explain: 'A serial log that prints the Wi-Fi password, a hidden /debug page or a "factory test" command over UART are open doors for anyone holding the device. Strip them from release builds.',
    examples: [
      {
        label: ARDUINO,
        lang: 'cpp',
        wrong: `Serial.print("Connecting with password: ");
Serial.println(password);
server.on("/debug/dump", handleDumpConfig);`,
        right: `#ifdef BENCH_BUILD
Serial.println("Connecting to Wi-Fi...");     // never print the secret itself
server.on("/debug/status", handleStatus);     // bench builds only
#endif`,
      },
    ],
  },
  {
    key: 'iot-local-interfaces',
    weight: 2,
    title: 'Local web pages, Bluetooth and setup mode need authorisation',
    ref: 'ETSI EN 303 645 5.6 · OWASP IoT I2, I9',
    question: 'Does the device\'s local web page, Bluetooth service or setup hotspot ask for the owner\'s credentials, and does setup mode close itself after provisioning or a timeout?',
    explain: 'An open local control page lets anyone on the same Wi-Fi — a guest, a neighbour on a shared network — switch the device, change its settings or read data. A setup hotspot that stays open forever lets anyone reprovision the device.',
  },
  {
    key: 'iot-per-device-identity',
    weight: 3,
    title: 'Each device has its own identity in the cloud',
    ref: 'ETSI EN 303 645 5.4, 5.5 · OWASP IoT I3, I8',
    question: 'Does every device have its own cloud credential or certificate, and does the broker/cloud only let it publish and subscribe to its own topics?',
    explain: 'If every device shares one MQTT login, one stolen device lets an attacker read and control all of them, and you cannot shut out just that one. Per-device credentials plus topic rules (an MQTT ACL, AWS IoT policies) contain the damage to one unit you can revoke.',
  },
  {
    key: 'iot-update-plan',
    weight: 2,
    title: 'You can ship security fixes, and say for how long',
    ref: 'ETSI EN 303 645 5.2, 5.3 · OWASP IoT I4, I5',
    question: 'Can you push a security update to devices already in customers\' hands, is there a way for people to report a vulnerability to you, and do you state how long the device will get updates?',
    explain: 'Every device ships with bugs, and libraries like the Wi-Fi stack or TLS get security fixes. Without an update path, a known flaw stays in the field forever. A security contact (an email or a /security page) means a researcher can warn you instead of publishing.',
  },
  {
    key: 'iot-components-current',
    weight: 1,
    title: 'Board packages and libraries are current',
    ref: 'OWASP IoT I5',
    question: 'Are your board package (ESP32 Arduino core, ESP-IDF version), RTOS and libraries a supported version with security fixes, and do you check them before each release?',
    explain: 'Old ESP-IDF and Arduino cores carry fixed vulnerabilities in Wi-Fi, Bluetooth and TLS. Pin versions in platformio.ini or your IDF manifest and update them on purpose.',
  },
  {
    key: 'iot-data-and-reset',
    weight: 1,
    title: 'Personal data is minimal, and factory reset wipes it',
    ref: 'ETSI EN 303 645 5.8, 5.11 · OWASP IoT I6',
    question: 'Does the device send only the data the product needs, and does factory reset erase Wi-Fi credentials, tokens and personal data — so a resold unit carries nothing of the last owner?',
    explain: 'Devices are resold, returned and thrown away. A reset that leaves the old owner\'s Wi-Fi password and cloud token in flash hands both to the next person. The NDPA also expects you to collect only what you need.',
  },
];

/** Which checklist item each scanner iot.* finding is evidence against. */
export const IOT_FINDING_ITEM = {
  'iot.hardcoded_credentials': 'iot-no-hardcoded-secrets',
  'iot.default_credentials': 'iot-no-default-passwords',
  'iot.tls_not_verified': 'iot-encrypted-transport',
  'iot.plaintext_mqtt': 'iot-encrypted-transport',
  'iot.plaintext_http': 'iot-encrypted-transport',
  'iot.ota_no_password': 'iot-secure-updates',
  'iot.ota_insecure_transport': 'iot-secure-updates',
  'iot.no_flash_encryption': 'iot-flash-protection',
  'iot.no_secure_boot': 'iot-flash-protection',
  'iot.secret_logged': 'iot-debug-closed',
};

export function iotItem(key) {
  return IOT_ITEMS.find((i) => i.key === key) ?? null;
}

/** The RIGHT examples of one item, shaped as finding fixes. */
export function iotFixes(key) {
  return (iotItem(key)?.examples ?? []).map(({ label, lang, right }) => ({ label, lang, code: right }));
}

export function iotScore(answers) {
  return checklistScore(IOT_ITEMS, answers);
}

export function iotGaps(answers) {
  return checklistGaps(IOT_ITEMS, answers);
}
