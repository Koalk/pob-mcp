import { describe, it, expect, jest } from '@jest/globals';
import { advertisedTools, allToolSchemas, parseToolsets, toolsetBlockMessage, type ToolsetName } from '../../src/server/toolsets.js';
import { routeToolCall } from '../../src/server/toolRouter.js';

const names = (tools: { name: string }[]) => tools.map((t) => t.name);
const groups = (...g: ToolsetName[]) => new Set(g);
const all = { luaEnabled: true, tradeEnabled: true, weightedAvailable: true, toolsets: null };

describe('parseToolsets', () => {
  it('returns null when unset or blank, which keeps today\'s behaviour', () => {
    expect(parseToolsets(undefined)).toBeNull();
    expect(parseToolsets('   ')).toBeNull();
  });

  it('parses a comma list and trims whitespace', () => {
    expect([...parseToolsets('base, lua ,trade')!].sort()).toEqual(['base', 'lua', 'trade']);
  });

  it('warns about and ignores unknown group names', () => {
    const warn = jest.fn();
    const parsed = parseToolsets('base,nope', warn);
    expect([...parsed!]).toEqual(['base']);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"nope"'));
  });

  it('falls back to the default set when no known group is named', () => {
    const warn = jest.fn();
    expect(parseToolsets('nope', warn)).toBeNull();
    expect(warn).toHaveBeenCalled();
  });
});

describe('advertisedTools', () => {
  it('lists the default set with no Lua and no trade, and no duplicate names', () => {
    const tools = advertisedTools({ luaEnabled: false, tradeEnabled: false, weightedAvailable: false, toolsets: null });
    expect(tools).toHaveLength(40);
    expect(names(tools).some((n) => n.startsWith('lua_'))).toBe(false);
  });

  it('keeps the Lua-plus-trade count when no toolsets are set', () => {
    const tools = advertisedTools({ ...all, weightedAvailable: false });
    expect(tools).toHaveLength(112);
    expect(new Set(names(tools)).size).toBe(tools.length);
    expect(names(allToolSchemas())).toEqual(expect.arrayContaining(names(tools)));
  });

  it('advertises only the named groups', () => {
    const tools = advertisedTools({ ...all, toolsets: groups('base', 'validation') });
    expect(names(tools)).toEqual(expect.arrayContaining(['validate_build', 'analyze_build']));
    expect(tools).toHaveLength(18 + 1);
  });

  it('still applies the Lua gate to lua, config and buildGoals when POB_LUA_ENABLED is off', () => {
    const tools = advertisedTools({
      luaEnabled: false, tradeEnabled: false, weightedAvailable: false,
      toolsets: groups('base', 'lua', 'config', 'buildGoals'),
    });
    expect(tools.map((t) => t.name)).toEqual(names(advertisedTools({
      luaEnabled: false, tradeEnabled: false, weightedAvailable: false, toolsets: groups('base'),
    })));
  });

  it('still applies the trade gate when POE_TRADE_ENABLED is off', () => {
    const tools = advertisedTools({ ...all, tradeEnabled: false, toolsets: groups('trade') });
    expect(tools).toHaveLength(0);
  });

  it('hides find_weighted_trade_items without a session even when trade is selected', () => {
    const tools = advertisedTools({ ...all, weightedAvailable: false, toolsets: groups('trade') });
    expect(names(tools)).not.toContain('find_weighted_trade_items');
    expect(names(tools)).toContain('search_trade_items');
  });
});

describe('toolsetBlockMessage', () => {
  it('blocks nothing when POB_TOOLSETS is unset', () => {
    expect(toolsetBlockMessage('lua_get_stats', null)).toBeNull();
  });

  it('names the group and the env var for a tool outside the enabled groups', () => {
    const message = toolsetBlockMessage('lua_get_stats', groups('base'));
    expect(message).toMatch(/"lua" tool group/);
    expect(message).toMatch(/POB_TOOLSETS/);
  });

  it('allows tools in enabled groups and unknown tool names', () => {
    const toolsets = groups('base');
    expect(toolsetBlockMessage('list_builds', toolsets)).toBeNull();
    expect(toolsetBlockMessage('not_a_tool', toolsets)).toBeNull();
  });
});

describe('routeToolCall with POB_TOOLSETS', () => {
  it('refuses a tool from a disabled group before dispatching it', async () => {
    const deps = {
      contextBuilder: {},
      toolsets: new Set(['base']),
    } as never;
    await expect(routeToolCall('lua_get_stats', { category: 'all' }, deps))
      .rejects.toThrow(/"lua" tool group.*POB_TOOLSETS/);
  });
});
