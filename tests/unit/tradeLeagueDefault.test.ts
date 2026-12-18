import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import { routeToolCall } from '../../src/server/toolRouter.js';
import { getToolSchemas, getTradeToolSchemas, getPoeNinjaToolSchemas } from '../../src/server/toolSchemas.js';

const LEAGUE_TOOLS = [
  'search_trade_items',
  'find_weighted_trade_items',
  'find_resistance_gear',
  'search_cluster_jewels',
  'generate_shopping_list',
  'get_currency_rates',
  'find_arbitrage',
  'calculate_trading_profit',
];

function makeDeps(searchItems: jest.Mock) {
  const contextBuilder = {
    buildHandlerContext: () => ({ buildService: { readBuild: async () => { throw new Error('no build'); } } }),
    buildWatchContext: () => ({}),
    buildLuaContext: () => ({}),
    buildItemSkillContext: () => ({}),
    buildOptimizationContext: () => ({}),
    buildExportContext: () => ({}),
    buildSkillGemContext: () => ({}),
    buildValidationContext: () => ({}),
  };
  return {
    contextBuilder,
    tradeClient: { searchItems, getLeagues: jest.fn() },
    statMapper: null,
    recommendationEngine: null,
    ninjaClient: {},
    getLuaClient: () => null,
    ensureLuaClient: async () => {},
  };
}

describe('trade league default (POE_LEAGUE)', () => {
  const saved = process.env.POE_LEAGUE;

  beforeEach(() => {
    delete process.env.POE_LEAGUE;
  });

  afterEach(() => {
    if (saved === undefined) delete process.env.POE_LEAGUE;
    else process.env.POE_LEAGUE = saved;
  });

  describe('schemas', () => {
    it.each(LEAGUE_TOOLS)('%s no longer requires league in its schema', (tool) => {
      const all = [...getToolSchemas(), ...getTradeToolSchemas(), ...getPoeNinjaToolSchemas()];
      const schema = all.find((t) => t.name === tool)?.inputSchema as { required?: string[] } | undefined;
      expect(schema).toBeDefined();
      expect(schema?.required ?? []).not.toContain('league');
    });
  });

  describe('when league is omitted and POE_LEAGUE is unset', () => {
    it.each(LEAGUE_TOOLS)('%s fails with a message naming POE_LEAGUE and get_leagues', async (tool) => {
      const searchItems = jest.fn();
      const extra: Record<string, Record<string, unknown>> = {
        find_weighted_trade_items: { slot: 'Amulet' },
        search_cluster_jewels: { jewel_size: 'Large' },
        generate_shopping_list: { build_name: 'x' },
        calculate_trading_profit: { currency_chain: ['Chaos Orb', 'Divine Orb'] },
      };
      const args = extra[tool] ?? {};
      await expect(routeToolCall(tool, args, makeDeps(searchItems) as never)).rejects.toThrow(
        /league.*POE_LEAGUE.*get_leagues|POE_LEAGUE.*get_leagues/,
      );
      expect(searchItems).not.toHaveBeenCalled();
    });
  });

  describe('when POE_LEAGUE is set', () => {
    it('uses POE_LEAGUE for search_trade_items when league is omitted', async () => {
      process.env.POE_LEAGUE = 'Settlers';
      const searchItems = jest.fn(async () => ({ id: 's', total: 0, result: [] }));
      await routeToolCall('search_trade_items', { name: 'Headhunter' }, makeDeps(searchItems) as never);
      expect(searchItems).toHaveBeenCalledWith('Settlers', expect.anything());
    });

    it('lets an explicit league override POE_LEAGUE', async () => {
      process.env.POE_LEAGUE = 'Settlers';
      const searchItems = jest.fn(async () => ({ id: 's', total: 0, result: [] }));
      await routeToolCall('search_trade_items', { name: 'Headhunter', league: 'Standard' }, makeDeps(searchItems) as never);
      expect(searchItems).toHaveBeenCalledWith('Standard', expect.anything());
    });

    it('uses POE_LEAGUE for get_item_price when league is omitted', async () => {
      process.env.POE_LEAGUE = 'Settlers';
      const searchItems = jest.fn(async () => ({ id: 's', total: 0, result: [] }));
      await routeToolCall('get_item_price', { item_name: 'Headhunter' }, makeDeps(searchItems) as never);
      expect(searchItems).toHaveBeenCalledWith('Settlers', expect.anything());
    });
  });

  it('keeps Standard as the get_item_price default when neither league nor POE_LEAGUE is set', async () => {
    const searchItems = jest.fn(async () => ({ id: 's', total: 0, result: [] }));
    await routeToolCall('get_item_price', { item_name: 'Headhunter' }, makeDeps(searchItems) as never);
    expect(searchItems).toHaveBeenCalledWith('Standard', expect.anything());
  });
});
