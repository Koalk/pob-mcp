import { describe, it, expect } from '@jest/globals';
import {
  getToolSchemas, getLuaToolSchemas, getOptimizationToolSchemas, getConfigToolSchemas,
  getValidationToolSchemas, getExportToolSchemas, getSkillGemToolSchemas, getTradeToolSchemas,
  getPoeNinjaToolSchemas, getBuildGoalsToolSchemas,
} from '../../src/server/toolSchemas.js';

const fullEnvTools = () => [
  ...getToolSchemas(),
  ...getLuaToolSchemas(),
  ...getOptimizationToolSchemas(),
  ...getConfigToolSchemas(),
  ...getValidationToolSchemas(),
  ...getExportToolSchemas(),
  ...getSkillGemToolSchemas(),
  ...getTradeToolSchemas(),
  ...getPoeNinjaToolSchemas(),
  ...getBuildGoalsToolSchemas(),
];

const byName = (name: string) => {
  const tool = fullEnvTools().find((t) => t.name === name);
  if (!tool) throw new Error(`missing tool ${name}`);
  return tool;
};

describe('tool description budget', () => {
  it.each([
    'lua_stat_weights', 'classify_item_affixes', 'lua_simulate', 'batch_modify',
    'find_affix_tiers', 'analyze_defenses', 'set_config', 'parse_item',
    'export_full_stats', 'lua_get_ailments',
  ])('keeps %s description under 500 chars', (name) => {
    expect(byName(name).description.length).toBeLessThanOrEqual(500);
  });

  it('keeps the lua_set_tree node-connection rule', () => {
    expect(byName('lua_set_tree').description).toMatch(/connected path from the class start node/);
    expect(byName('lua_set_tree').description).toMatch(/silently dropped/);
  });

  it('keeps the lua_load_build do-not-follow-up rule', () => {
    expect(byName('lua_load_build').description).toMatch(/do NOT immediately follow with lua_get_stats/);
  });

  it('keeps the output-contract wording the model reads results against', () => {
    expect(byName('classify_item_affixes').description).toMatch(/a magic item holds one of each/);
    expect(byName('set_config').description).toMatch(/Kraityn/);
    expect(byName('lua_stat_weights').description).toMatch(/not shown as zero/);
    expect(byName('lua_stat_weights').description).toMatch(/\[nonlinear\]/);
  });

  it('does not repeat the Lua bridge prefix in Lua-gated descriptions', () => {
    for (const t of [...getLuaToolSchemas(), ...getConfigToolSchemas()]) {
      expect(t.description).not.toMatch(/Requires Lua bridge/);
    }
  });

  it('does not repeat the trade env-flag sentence in trade tool descriptions', () => {
    for (const t of getTradeToolSchemas()) {
      expect(t.description).not.toMatch(/REQUIRES: POE_TRADE_ENABLED/);
    }
  });
});
