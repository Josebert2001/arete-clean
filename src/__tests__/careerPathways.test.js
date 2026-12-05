import { describe, expect, it } from 'vitest';
import { PATHWAYS, allSteps, getPathway, pathwayProgress, pathwayStepKey, pathwaysForLab, stepDone } from '../data/careerPathways';
import { LINUX_LABS, getLab } from '../data/linuxLabs';
import { careerStarters } from '../data/careers';
import { trackMeta } from '../data/trackMeta';

const ROOM_IDS = new Set(trackMeta.security.moduleIndex.map((m) => m.id));
const empty = () => ({ rooms: new Set(), labs: new Set(), ticks: new Set() });

describe('career pathways data', () => {
  it('offers the three pathways asked for', () => {
    expect(PATHWAYS.map((p) => p.id)).toEqual(['soc', 'ethical-hacking', 'grc']);
  });

  it('points only at rooms, labs and worksheets that exist', () => {
    for (const pathway of PATHWAYS) {
      for (const step of allSteps(pathway)) {
        const where = `${pathway.id}#${step.id}`;
        if (step.kind === 'room') expect(ROOM_IDS.has(step.id), where).toBe(true);
        else if (step.kind === 'lab') expect(getLab(step.id), where).not.toBeNull();
        else if (step.kind === 'practice') expect(careerStarters[step.path], where).toBeTruthy();
        else if (step.kind === 'project') {
          expect(step.brief && step.include.length, where).toBeTruthy();
          if (step.from) expect(getLab(step.from), where).not.toBeNull();
        } else expect(step.kind, where).toBe('read');
      }
    }
  });

  it('has unique step ids within a pathway (they are stored as ticks)', () => {
    for (const pathway of PATHWAYS) {
      const ids = allSteps(pathway).map((s) => s.id);
      expect(new Set(ids).size, pathway.id).toBe(ids.length);
    }
  });

  it('uses every lab in at least one pathway, and every lab tag agrees', () => {
    for (const lab of LINUX_LABS) {
      const using = pathwaysForLab(lab.id).map((p) => p.id);
      expect(using.length, lab.id).toBeGreaterThan(0);
      for (const id of using) expect(lab.pathways, `${lab.id} is used by ${id}`).toContain(id);
    }
  });

  it('ends every pathway with portfolio projects', () => {
    for (const pathway of PATHWAYS) {
      const last = pathway.stages.at(-1);
      expect(last.steps.every((s) => s.kind === 'project'), pathway.id).toBe(true);
    }
  });

  it('never promises a job, salary or qualification', () => {
    const text = JSON.stringify(PATHWAYS);
    expect(text).not.toMatch(/guarantee(d|s)? (a |you )?(job|employment)|salary|₦|\bearn\b|certified by Areté|accredited/i);
  });
});

describe('progress', () => {
  it('reads rooms and labs from their own records and the rest from ticks', () => {
    const soc = getPathway('soc');
    const sources = empty();
    expect(pathwayProgress(soc, sources).done).toBe(0);
    expect(pathwayProgress(soc, sources).next).toMatchObject({ kind: 'room', id: 'sec-intro' });
    sources.rooms.add('sec-intro');
    sources.labs.add('lx-first-steps');
    const project = allSteps(soc).find((s) => s.kind === 'project');
    sources.ticks.add(pathwayStepKey(soc, project));
    expect(stepDone(soc, project, sources)).toBe(true);
    expect(pathwayProgress(soc, sources).done).toBe(3);
    // A tick for the same step id on another pathway does not count here.
    expect(stepDone(getPathway('grc'), { kind: 'project', id: project.id }, sources)).toBe(false);
  });

  it('a room id in the ticks record does not mark the room done', () => {
    const soc = getPathway('soc');
    const sources = empty();
    sources.ticks.add('soc#sec-intro');
    expect(stepDone(soc, { kind: 'room', id: 'sec-intro' }, sources)).toBe(false);
  });
});
