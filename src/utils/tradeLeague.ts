export const TRADE_LEAGUE_TOOLS = new Set([
  "search_trade_items",
  "find_weighted_trade_items",
  "find_resistance_gear",
  "search_cluster_jewels",
  "generate_shopping_list",
  "get_currency_rates",
  "find_arbitrage",
  "calculate_trading_profit",
]);

export function defaultTradeLeague(): string | undefined {
  return process.env.POE_LEAGUE?.trim() || undefined;
}

export function resolveTradeLeague(tool: string, league: unknown): string {
  if (typeof league === "string" && league.trim() !== "") return league;
  const fallback = defaultTradeLeague();
  if (fallback) return fallback;
  throw new Error(`${tool}: league is required. Pass league, or set POE_LEAGUE. Use get_leagues to list league names.`);
}
