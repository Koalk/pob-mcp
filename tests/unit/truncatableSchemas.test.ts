import { describe, it, expect } from '@jest/globals';
import {
  getToolSchemas, getLuaToolSchemas, getOptimizationToolSchemas, getConfigToolSchemas,
  getValidationToolSchemas, getExportToolSchemas, getSkillGemToolSchemas, getTradeToolSchemas,
  getPoeNinjaToolSchemas, getBuildGoalsToolSchemas,
} from '../../src/server/toolSchemas.js';
import {
  shouldTruncate, resolveMaxResponseChars, wrapWithTruncation, DEFAULT_MAX_RESPONSE_CHARS,
  narrowingArgumentsOf,
} from '../../src/server/responseUtils.js';

const allTools = () => [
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

const OPT_OUT = new Set([
  'export_build', 'export_build_summary', 'export_full_stats',
  'snapshot_build', 'list_snapshots', 'restore_snapshot', 'lua_get_build_snapshot',
  'lua_get_tree', 'generate_weighted_trade_query', 'get_build_notes',
]);

describe('response cap policy', () => {
  it('keeps every tool the old opt-in allowlist covered', () => {
    const legacy = ['analyze_build', 'analyze_defenses', 'suggest_optimal_nodes',
      'optimize_tree', 'analyze_items', 'optimize_skill_links', 'create_budget_build',
      'search_trade_items', 'find_item_upgrades', 'find_resistance_gear', 'compare_trade_items',
      'search_cluster_jewels', 'generate_shopping_list', 'validate_build', 'get_passive_upgrades',
      'analyze_skill_links', 'suggest_support_gems', 'find_optimal_links', 'compare_gem_setups',
      'lua_get_stats', 'suggest_masteries'];
    const tools = allTools();
    for (const name of legacy) {
      expect(shouldTruncate(name, tools)).toBe(true);
    }
  });

  it('caps the unbounded-output tools that were never opted in', () => {
    const leaks = ['find_best_anointment', 'plan_leveling', 'get_build_issues',
      'analyze_build_cluster_jewels', 'list_builds', 'get_equipped_items', 'list_craftable_mods'];
    const tools = allTools();
    for (const name of leaks) {
      expect(shouldTruncate(name, tools)).toBe(true);
    }
  });

  it('caps every tool except the opt-out list', () => {
    const tools = allTools();
    for (const t of tools) {
      expect({ name: t.name, capped: shouldTruncate(t.name, tools) })
        .toEqual({ name: t.name, capped: !OPT_OUT.has(t.name) });
    }
  });

  it('opts out exactly the data-integrity tools', () => {
    const tools = allTools();
    for (const name of OPT_OUT) {
      expect(tools.find((t) => t.name === name)?.truncatable).toBe(false);
    }
    expect(tools.filter((t) => t.truncatable === false).map((t) => t.name).sort())
      .toEqual([...OPT_OUT].sort());
  });

  it('never caps tools whose name marks raw build data or snapshots', () => {
    const dataTools = allTools().filter((t) => /xml|snapshot/i.test(t.name));
    expect(dataTools.length).toBeGreaterThan(0);
    for (const t of dataTools) {
      expect(t.truncatable).toBe(false);
    }
  });

  it('shouldTruncate caps unflagged tools and skips opted-out and unknown ones', () => {
    const tools = [{ name: 'a' }, { name: 'b', truncatable: false }];
    expect(shouldTruncate('a', tools)).toBe(true);
    expect(shouldTruncate('b', tools)).toBe(false);
    expect(shouldTruncate('missing', tools)).toBe(false);
  });

  it('reads POB_MAX_RESPONSE_CHARS, defaulting to 5000 and allowing 0 to disable', () => {
    expect(DEFAULT_MAX_RESPONSE_CHARS).toBe(5000);
    expect(resolveMaxResponseChars(undefined)).toBe(5000);
    expect(resolveMaxResponseChars('')).toBe(5000);
    expect(resolveMaxResponseChars('   ')).toBe(5000);
    expect(resolveMaxResponseChars('12000')).toBe(12000);
    expect(resolveMaxResponseChars('0')).toBe(0);
    expect(resolveMaxResponseChars('abc')).toBe(5000);
    expect(resolveMaxResponseChars('-1')).toBe(5000);
    expect(resolveMaxResponseChars('1.5')).toBe(5000);
  });

  it('wrapWithTruncation leaves text whole when the cap is 0', () => {
    const big = 'x'.repeat(20000);
    const result = wrapWithTruncation({ content: [{ type: 'text', text: big }] }, 0);
    expect(result.content[0].text).toBe(big);
  });

  it('wrapWithTruncation cuts text over the cap at the configured length', () => {
    const big = 'x'.repeat(20000);
    const result = wrapWithTruncation({ content: [{ type: 'text', text: big }] }, 6000);
    expect(result.content[0].text.startsWith('x'.repeat(6000))).toBe(true);
    expect(result.content[0].text.length).toBeLessThan(6500);
    expect(result.content[0].text).toContain('[Response truncated:');
  });
});

describe('truncation footer', () => {
  const lines = Array.from({ length: 2000 }, (_, i) => `row ${i} value`).join('\n');
  const cut = (narrowing?: string[]) =>
    wrapWithTruncation({ content: [{ type: 'text', text: lines }] }, 1000, narrowing).content[0].text;

  it('states how many characters were omitted, so kept plus omitted equals the whole', () => {
    const text = cut();
    const match = text.match(/omitted (\d+) of (\d+) characters/);
    expect(match).not.toBeNull();
    const kept = text.slice(0, text.indexOf('\n\n[Response truncated'));
    expect(kept.length + Number(match![1])).toBe(Number(match![2]));
    expect(Number(match![2])).toBe(lines.length);
  });

  it('names the narrowing arguments the tool accepts', () => {
    expect(cut(['limit', 'search'])).toContain('Narrow the output with the limit, search arguments.');
    expect(cut(['category'])).toContain('Narrow the output with the category argument.');
  });

  it('says plainly when the tool has no narrowing argument', () => {
    expect(cut([])).toContain('This tool has no argument that narrows the output.');
  });

  it('reads narrowing arguments from the schema, skipping required and non-narrowing ones', () => {
    const schema = {
      name: 't',
      inputSchema: {
        type: 'object' as const,
        properties: { limit: {}, search: {}, slot: {}, include_node_ids: {}, build_name: {} },
        required: ['slot', 'build_name'],
      },
    };
    expect(narrowingArgumentsOf(schema)).toEqual(['limit', 'search']);
    expect(narrowingArgumentsOf(undefined)).toEqual([]);
  });

  it('points real tools at their own arguments', () => {
    const tools = allTools();
    const of = (name: string) => narrowingArgumentsOf(tools.find((t) => t.name === name));
    expect(of('find_affix_tiers')).toEqual(expect.arrayContaining(['max_results']));
    expect(of('find_affix_tiers')).not.toContain('search');
    expect(of('lua_get_stats')).toEqual(['category']);
    expect(of('analyze_build')).toEqual([]);
  });
});
