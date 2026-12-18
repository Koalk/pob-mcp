import { describe, it, expect } from '@jest/globals';
import { handleLuaGetStats } from '../../src/handlers/luaHandlers.js';
import { getLuaToolSchemas } from '../../src/server/toolSchemas.js';
import { textOf } from '../helpers/response.js';

type Context = Parameters<typeof handleLuaGetStats>[0];

const contextReturning = (stats: Record<string, unknown>): Context =>
  ({
    ensureLuaClient: async () => {},
    getLuaClient: () => ({ getStats: async () => stats }),
  }) as unknown as Context;

const stats = {
  TotalDPS: 1200,
  Life: 4000,
  FireResist: 75,
  _meta: { treeVersion: '3.25', level: 90, buildName: 'b' },
};

describe('handleLuaGetStats', () => {
  it('omits the _meta block from the default output', async () => {
    const text = textOf(await handleLuaGetStats(contextReturning(stats)));
    expect(text).not.toContain('_meta');
    expect(text).not.toContain('[object Object]');
    expect(text).toContain('TotalDPS: 1200');
  });

  it("omits the _meta block from category='all' output", async () => {
    const text = textOf(await handleLuaGetStats(contextReturning(stats), 'all'));
    expect(text).not.toContain('_meta');
    expect(text).not.toContain('[object Object]');
  });

  it("omits the _meta block from category-specific output", async () => {
    const text = textOf(await handleLuaGetStats(contextReturning(stats), 'defense'));
    expect(text).not.toContain('_meta');
    expect(text).not.toContain('[object Object]');
    expect(text).toContain('Life: 4000');
  });
});

describe('lua_get_stats schema', () => {
  it("describes category='all' as a curated summary, not a full dump", () => {
    const tool = getLuaToolSchemas().find((t) => t.name === 'lua_get_stats');
    expect(tool).toBeDefined();
    expect(tool!.description).not.toMatch(/everything/i);
    expect(tool!.description).toMatch(/curated summary/i);
    expect(tool!.description).toContain('export_full_stats');
  });
});
