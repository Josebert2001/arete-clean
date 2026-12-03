import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SiwesProjects from '../pages/SiwesProjects';
import SiwesProjectKit from '../pages/SiwesProjectKit';
import {
  SIWES_KITS, SIWES_KITS_STORAGE_KEY, buildKitWriteup, buildPermissionRequest, getSiwesKit, kitStepId, kitSteps,
} from '../data/siwesProjectKits';
import { trackMeta } from '../data/trackMeta';

const mocks = vi.hoisted(() => ({ profile: null }));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: null, profile: mocks.profile, authLoading: false }),
}));

describe('SIWES project kit data', () => {
  it('has unique kit ids and unique step ids within each kit', () => {
    const ids = SIWES_KITS.map(k => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const kit of SIWES_KITS) {
      const stepIds = kitSteps(kit).map(s => s.id);
      expect(new Set(stepIds).size, kit.id).toBe(stepIds.length);
      for (const id of [kit.id, ...stepIds]) expect(id).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it('starts every kit with the signed permission and ends with the reviewed write-up', () => {
    for (const kit of SIWES_KITS) {
      const steps = kitSteps(kit);
      expect(steps[0].id).toBe('permission');
      expect(steps.at(-1).id).toBe('writeup');
    }
  });

  it('fills every field the pages and templates print', () => {
    for (const kit of SIWES_KITS) {
      for (const field of ['title', 'summary', 'time', 'goodFor', 'direction', 'ask', 'deliverable', 'findingsPrompt']) {
        expect(kit[field], `${kit.id}.${field}`).toBeTruthy();
      }
      expect(kit.will.length, kit.id).toBeGreaterThan(1);
      expect(kit.willNot.length, kit.id).toBeGreaterThan(1);
      expect(kit.steps.length, kit.id).toBeGreaterThan(2);
    }
  });

  it('only points at Security rooms that exist', () => {
    const roomIds = new Set(trackMeta.security.moduleIndex.map(m => m.id));
    for (const kit of SIWES_KITS) {
      for (const id of kit.prepare) expect(roomIds.has(id), `${kit.id} → ${id}`).toBe(true);
    }
  });

  it('never tells a student to scan or test a system', () => {
    for (const kit of SIWES_KITS) {
      const doing = [...kit.will, ...kit.steps.map(s => s.text)].join(' ').toLowerCase();
      expect(doing, kit.id).not.toMatch(/\b(nmap|port scan|scan the|pentest|penetration test|exploit|crack)\b/);
    }
  });

  it('builds a permission request that carries the kit scope and a signature line', () => {
    const kit = getSiwesKit('network-review');
    const text = buildPermissionRequest(kit);
    expect(text).toContain(kit.title);
    for (const line of kit.willNot) expect(text).toContain(line);
    expect(text).toMatch(/Signature and stamp/);
    expect(text).toMatch(/independent of the University of Uyo/);
  });

  it('labels the write-up a self-reported record, never a certificate', () => {
    const text = buildKitWriteup(getSiwesKit('backup-restore'));
    expect(text).toMatch(/self-reported record/);
    expect(text).toMatch(/not a certificate/);
    expect(text).toMatch(/remove:/);
  });

  it('returns null for an unknown kit', () => {
    expect(getSiwesKit('nope')).toBeNull();
  });
});

describe('SIWES project kit pages', () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.profile = { department: 'cybersecurity', level: 300 };
  });

  const renderAt = path => render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/siwes/projects" element={<SiwesProjects />} />
        <Route path="/siwes/projects/:kitId" element={<SiwesProjectKit />} />
      </Routes>
    </MemoryRouter>
  );

  it('lists every kit', () => {
    renderAt('/siwes/projects');
    for (const kit of SIWES_KITS) expect(screen.getByText(kit.title)).toBeTruthy();
  });

  it('shows a kit with its scope, downloads and steps, and saves a tick', () => {
    const kit = getSiwesKit('asset-inventory');
    renderAt(`/siwes/projects/${kit.id}`);
    expect(screen.getByRole('heading', { name: kit.title })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Permission request/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Write-up template/ })).toBeTruthy();
    expect(screen.getByText(kit.willNot[0])).toBeTruthy();

    const first = kitSteps(kit)[0];
    fireEvent.click(screen.getByLabelText(new RegExp(first.text.slice(0, 30))));
    const saved = JSON.parse(localStorage.getItem(SIWES_KITS_STORAGE_KEY));
    expect(saved.completedModules).toEqual([kitStepId(kit, first)]);
    expect(saved.marks[kitStepId(kit, first)].d).toBe(1);
  });

  it('says so when a kit does not exist', () => {
    renderAt('/siwes/projects/nope');
    expect(screen.getByRole('heading', { name: 'Project kit not found' })).toBeTruthy();
  });

  it('keeps the kits to 300L Cybersecurity students', () => {
    mocks.profile = { department: 'general', level: 300 };
    renderAt('/siwes/projects');
    expect(screen.queryByText(SIWES_KITS[0].title)).toBeNull();
    expect(screen.getByText(/300 Level Cybersecurity students/)).toBeTruthy();
  });
});
