import { describe, it, expect } from '@jest/globals';
import { readFileSync } from 'fs';
import path from 'path';
import { XMLParser } from 'fast-xml-parser';
import { SkillGemService } from '../../src/services/skillGemService';
import { handleAnalyzeSkillLinks } from '../../src/handlers/skillGemHandlers';
import type { PoBBuild } from '../../src/types';
import { textOf } from '../helpers/response.js';

const FIXTURE = path.resolve(__dirname, '../fixtures/legacy-skills.xml');

const parseBuild = (): PoBBuild =>
  new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '' }).parse(
    readFileSync(FIXTURE, 'utf8'),
  ).PathOfBuilding as PoBBuild;

describe('skill groups in the legacy <Skills> format', () => {
  it('reads direct <Skill> children of <Skills> when there is no <SkillSet>', () => {
    const analysis = new SkillGemService().analyzeSkillLinks(parseBuild(), 0);
    expect(analysis.activeSkill.name).toBe('Toxic Rain');
    expect(analysis.linkCount).toBe(6);
  });

  it('exposes every legacy socket group by index', () => {
    const analysis = new SkillGemService().analyzeSkillLinks(parseBuild(), 1);
    expect(analysis.linkCount).toBe(6);
  });

  it('analyze_skill_links succeeds on a legacy-format build', async () => {
    const context = {
      buildService: { readBuild: async () => parseBuild() },
      skillGemService: new SkillGemService(),
    } as never;
    const response = await handleAnalyzeSkillLinks(context, { build_name: 'legacy-skills.xml' });
    expect(textOf(response)).toContain('=== Skill Analysis: Toxic Rain ===');
  });
});
