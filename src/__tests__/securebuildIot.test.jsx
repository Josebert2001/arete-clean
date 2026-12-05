import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { scanIot, isFirmwareProject } from '../../api/_lib/securebuild/iot.js';
import { IOT_ITEMS, IOT_FINDING_ITEM, iotScore, iotGaps, iotFixes } from '../data/securebuild/iotChecks';
import { FINDINGS, findingInfo } from '../data/securebuild/findings';
import { buildFixPlan } from '../data/securebuild/auditWizard';

const keys = (findings) => findings.map((f) => f.key);

// Put an example into a file the scanner treats as firmware.
function asFirmware(ex, text = ex) {
  if (ex.lang === 'python') return { path: 'main.py', text: `import network\nwlan = network.WLAN(network.STA_IF)\n${text}` };
  if (ex.lang === 'text') return { path: 'sdkconfig', text };
  const header = ex.lang === 'c' ? '#include "esp_wifi.h"' : '#include <WiFi.h>';
  return { path: ex.lang === 'c' ? 'main/main.c' : 'src/main.cpp', text: `${header}\n${text}` };
}

const EXPECT_WRONG = {
  'iot-no-default-passwords': ['iot.hardcoded_credentials'],
  'iot-no-hardcoded-secrets': ['iot.hardcoded_credentials'],
  'iot-encrypted-transport': ['iot.plaintext_http', 'iot.plaintext_mqtt', 'iot.tls_not_verified'],
  'iot-secure-updates': ['iot.ota_no_password', 'iot.ota_insecure_transport', 'iot.plaintext_http'],
  'iot-flash-protection': ['iot.no_flash_encryption', 'iot.no_secure_boot'],
  'iot-debug-closed': ['iot.secret_logged'],
};
const PROBLEMS = Object.keys(IOT_FINDING_ITEM);

describe('scanIot — every WRONG example is caught, every RIGHT one passes', () => {
  for (const item of IOT_ITEMS.filter((i) => i.examples)) {
    for (const ex of item.examples) {
      it(`${item.key} · ${ex.label}`, () => {
        const wrong = keys(scanIot([asFirmware(ex, ex.wrong)]));
        expect(wrong.some((k) => EXPECT_WRONG[item.key].includes(k)), `wrong: ${wrong.join(',')}`).toBe(true);
        const right = keys(scanIot([asFirmware(ex, ex.right)]));
        expect(right.filter((k) => PROBLEMS.includes(k)), 'right').toEqual([]);
      });
    }
  }
});

describe('scanIot — details', () => {
  it('names the kind of credential and never stores it whole', () => {
    const text = '#include <WiFi.h>\n#include <PubSubClient.h>\nconst char* password = "SuperSecret2024";\n#define BLYNK_AUTH_TOKEN "aB3dE5fG7hJ9kL1mN3pQ5rS7tU9vW1xY"\nmqtt.connect("plug-01", "admin", "brokerPassword1");';
    const f = scanIot([{ path: 'src/main.cpp', text }]).filter((x) => x.key === 'iot.hardcoded_credentials');
    expect(f.map((x) => x.detail.kind).sort()).toEqual(['MQTT password', 'Wi-Fi password', 'cloud token']);
    for (const x of f) {
      expect(x.evidence).not.toMatch(/SuperSecret2024|aB3dE5fG7hJ9kL1mN3pQ5rS7tU9vW1xY|brokerPassword1/);
      expect(x.evidence).toMatch(/••••••/);
    }
    expect(f.find((x) => x.detail.kind === 'Wi-Fi password').location).toBe('src/main.cpp:3');
  });

  it('ignores placeholders, identifiers and library examples', () => {
    const text = '#include <WiFi.h>\nconst char* ssid = "OfficeWiFi";\nconst char* password = "YOUR_PASSWORD";\nWiFi.begin("ssid", "password");\n#define BLYNK_TEMPLATE_ID "TMPL12345678"\n#define MQTT_HOST "broker.example.com"';
    expect(scanIot([{ path: 'src/main.cpp', text }])).toEqual([]);
    const lib = '#include <WiFi.h>\nWiFi.begin("Home", "RealPassword99");';
    expect(scanIot([{ path: 'src/main.cpp', text: '#include <WiFi.h>' }, { path: 'lib/Wifi/examples/Basic/Basic.ino', text: lib }])).toEqual([]);
  });

  it('flags a default admin/admin login as critical', () => {
    const f = scanIot([{ path: 'plug.ino', text: 'if (!server.authenticate("admin", "admin")) return;' }]);
    expect(keys(f)).toContain('iot.default_credentials');
    expect(findingInfo('iot.default_credentials').severity).toBe('critical');
  });

  it('allows plain MQTT and HTTP inside the local network, and MQTT when TLS is used elsewhere', () => {
    const text = '#include <WiFi.h>\nhttp.begin("http://192.168.1.20/status");\nmqtt.setServer("10.0.0.5", 1883);';
    expect(keys(scanIot([{ path: 'a.ino', text }]))).not.toContain('iot.plaintext_http');
    const both = [{ path: 'a.ino', text: 'mqtt.setServer(host, 1883);' }, { path: 'b.cpp', text: '#include <WiFi.h>\nmqtt.setServer(host, 8883);' }];
    expect(keys(scanIot(both))).not.toContain('iot.plaintext_mqtt');
  });

  it('does not call a prompt a leaked secret', () => {
    const text = '#include <WiFi.h>\nSerial.println("Enter password:");\nSerial.printf("Token is %d chars\\n", 32);';
    expect(keys(scanIot([{ path: 'a.ino', text }]))).not.toContain('iot.secret_logged');
    expect(keys(scanIot([{ path: 'a.ino', text: 'Serial.printf("pw=%s", WIFI_PASSWORD);' }]))).toContain('iot.secret_logged');
  });

  it('checks the real sdkconfig, not just the defaults file', () => {
    const files = [
      { path: 'sdkconfig.defaults', text: '' },
      { path: 'sdkconfig', text: 'CONFIG_SECURE_BOOT=y\nCONFIG_SECURE_FLASH_ENC_ENABLED=y\n' },
    ];
    expect(scanIot(files)).toEqual([]);
  });

  it('leaves web projects alone, and survives junk', () => {
    expect(isFirmwareProject([{ path: 'src/App.jsx', text: 'const password = "hunter2hunter2";' }])).toBe(false);
    expect(scanIot([{ path: 'server/index.js', text: 'http.begin("http://example.com")' }])).toEqual([]);
    expect(scanIot(undefined)).toEqual([]);
    expect(scanIot([null, { path: 'a.ino' }, { path: 'b.ino', text: '' }])).toEqual([]);
    const many = Array.from({ length: 80 }, (_, i) => ({ path: `s${i}.ino`, text: 'const char* password = "RealPassword99";' }));
    expect(scanIot(many).length).toBeLessThanOrEqual(40);
  });
});

describe('IoT checklist content', () => {
  it('has unique storable keys, a standard reference, and code for the code problems', () => {
    expect(IOT_ITEMS).toHaveLength(11); // the project page says "Eleven checks"
    const k = IOT_ITEMS.map((i) => i.key);
    expect(new Set(k).size).toBe(k.length);
    for (const i of IOT_ITEMS) {
      expect(i.key).toMatch(/^[a-z0-9-]{1,40}$/);
      expect(i.ref).toMatch(/ETSI EN 303 645|OWASP IoT/);
      expect(i.weight).toBeGreaterThan(0);
      for (const ex of i.examples ?? []) expect(ex.wrong).not.toBe(ex.right);
    }
  });

  it('pins every iot finding to an item with fixes, and the catalogue to the map', () => {
    const findingKeys = Object.keys(FINDINGS).filter((x) => x.startsWith('iot.'));
    expect(Object.keys(IOT_FINDING_ITEM).sort()).toEqual(findingKeys.sort());
    for (const fk of findingKeys) {
      expect(IOT_ITEMS.map((i) => i.key)).toContain(IOT_FINDING_ITEM[fk]);
      expect(FINDINGS[fk].fixes.length, fk).toBeGreaterThan(0);
      expect(FINDINGS[fk].owasp).toMatch(/^OWASP IoT I\d+:2018/);
    }
    expect(iotFixes('nope')).toEqual([]);
  });

  it('scores and orders gaps like the other checklists', () => {
    expect(iotScore({})).toMatchObject({ inPlace: 0, total: 11, score: 0 });
    expect(iotScore(Object.fromEntries(IOT_ITEMS.map((i) => [i.key, 'yes']))).score).toBe(100);
    expect(iotGaps({ 'iot-components-current': 'no' })[0].key).toBe('iot-components-current');
  });

  it('joins the audit fix plan once any IoT answer is given', () => {
    expect(buildFixPlan({}).entries.some((e) => e.source === 'iot')).toBe(false);
    const plan = buildFixPlan({ iotAnswers: { 'iot-no-default-passwords': 'no', 'iot-data-and-reset': 'not_sure' } });
    expect(plan.entries.find((e) => e.id === 'iot:iot-no-default-passwords')).toMatchObject({ priority: 'now', severity: 'high' });
    expect(plan.entries.find((e) => e.id === 'iot:iot-data-and-reset')).toMatchObject({ priority: 'later', severity: 'low' });
  });
});

// ── The page ────────────────────────────────────────────────────────────────
const PROJECT = '11111111-1111-4111-8111-111111111111';
const db = vi.hoisted(() => ({ tables: {}, filters: [], upserts: [], upsertError: null }));
vi.mock('../lib/supabase', () => {
  const builder = (table) => {
    const filters = {};
    const b = {
      select: () => b,
      eq: (col, val) => { filters[col] = val; return b; },
      order: () => b,
      limit: () => b,
      maybeSingle: async () => ({ data: db.tables[table]?.[0] ?? null, error: null }),
      upsert: async (row) => { db.upserts.push({ table, row }); return { error: db.upsertError }; },
      then: (resolve) => {
        db.filters.push({ table, filters });
        const rows = (db.tables[table] ?? []).filter((r) => Object.entries(filters).every(([k, v]) => !(k in r) || r[k] === v));
        return Promise.resolve({ data: rows, error: null }).then(resolve);
      },
    };
    return b;
  };
  return { supabase: { from: builder }, authHeaders: async () => ({}) };
});
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
const { default: SecureBuildIot } = await import('../pages/securebuild/SecureBuildIot');

beforeEach(() => {
  Object.assign(db, {
    tables: {
      sb_projects: [{ id: PROJECT, name: 'SmartPlug', type: 'iot_device', category: 'other' }],
      sb_scans: [{ id: 'scan-1', status: 'done', sources: ['upload'] }],
      sb_checklist_answers: [],
      sb_findings: [{ id: 3, scan_id: 'scan-1', check_type: 'iot', finding_key: 'iot.ota_no_password', severity: 'high', evidence_masked: 'src/main.cpp:40 starts ArduinoOTA…', status: 'open' }],
    },
    filters: [],
    upserts: [],
    upsertError: null,
  });
});

describe('/securebuild/projects/:id/iot', () => {
  it('shows the checks with their standard, pins scan findings, and saves to the iot checklist', async () => {
    render(
      <MemoryRouter initialEntries={[`/securebuild/projects/${PROJECT}/iot`]}>
        <Routes><Route path="/securebuild/projects/:id/iot" element={<SecureBuildIot />} /></Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'IoT device checks' })).toBeInTheDocument();
    expect(screen.getByText(/Check 1 · ETSI EN 303 645 5.1/)).toBeInTheDocument();
    expect(await screen.findByText(/Your latest code scan found a problem here/)).toBeInTheDocument();
    expect(db.filters.find((f) => f.table === 'sb_findings').filters).toEqual({ scan_id: 'scan-1', check_type: 'iot' });

    const group = screen.getByRole('group', { name: IOT_ITEMS[0].question });
    fireEvent.click(group.querySelector('input[value="no"]'));
    await waitFor(() => expect(db.upserts).toHaveLength(1));
    expect(db.upserts[0].row).toMatchObject({ checklist: 'iot', item_key: 'iot-no-default-passwords', answer: 'no' });

    // An item without code shows plain "Why this matters" and no tabs.
    const plain = screen.getAllByRole('button', { name: 'Why this matters' })[0];
    fireEvent.click(plain);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  });

  it('says the checklist is not set up when the database does not allow it yet, and un-ticks the answer', async () => {
    db.upsertError = { code: '23514', message: 'new row for relation "sb_checklist_answers" violates check constraint "sb_checklist_answers_checklist_allowed"' };
    render(
      <MemoryRouter initialEntries={[`/securebuild/projects/${PROJECT}/iot`]}>
        <Routes><Route path="/securebuild/projects/:id/iot" element={<SecureBuildIot />} /></Routes>
      </MemoryRouter>,
    );
    const group = await screen.findByRole('group', { name: IOT_ITEMS[0].question });
    const no = group.querySelector('input[value="no"]');
    fireEvent.click(no);
    expect(await screen.findByRole('alert')).toHaveTextContent(/not set up on the database yet/);
    expect(screen.getByRole('alert')).not.toHaveTextContent(/violates/);
    expect(no).not.toBeChecked();
  });
});
