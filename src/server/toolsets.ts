/**
 * Tool groups (toolsets) advertised over ListTools.
 *
 * POB_TOOLSETS narrows the advertised list to the named groups. The per-group
 * env gates still apply: lua, config and buildGoals need POB_LUA_ENABLED, and
 * trade needs POE_TRADE_ENABLED. Unset means every group the gates allow.
 */

import {
  getToolSchemas, getLuaToolSchemas, getOptimizationToolSchemas, getConfigToolSchemas,
  getValidationToolSchemas, getExportToolSchemas, getSkillGemToolSchemas, getTradeToolSchemas,
  getPoeNinjaToolSchemas, getBuildGoalsToolSchemas,
  type ToolSchema,
} from "./toolSchemas.js";

export const TOOLSET_NAMES = [
  "base", "lua", "config", "buildGoals", "optimization", "validation",
  "export", "skillGem", "trade", "poeNinja",
] as const;

export type ToolsetName = (typeof TOOLSET_NAMES)[number];

const GROUP_GETTERS: Record<ToolsetName, () => ToolSchema[]> = {
  base: getToolSchemas,
  lua: getLuaToolSchemas,
  config: getConfigToolSchemas,
  buildGoals: getBuildGoalsToolSchemas,
  optimization: getOptimizationToolSchemas,
  validation: getValidationToolSchemas,
  export: getExportToolSchemas,
  skillGem: getSkillGemToolSchemas,
  trade: getTradeToolSchemas,
  poeNinja: getPoeNinjaToolSchemas,
};

export function allToolSchemas(): ToolSchema[] {
  return TOOLSET_NAMES.flatMap((group) => GROUP_GETTERS[group]());
}

const groupByTool = new Map<string, ToolsetName>(
  TOOLSET_NAMES.flatMap((group) => GROUP_GETTERS[group]().map((tool) => [tool.name, group] as const)),
);

export function parseToolsets(
  raw: string | undefined,
  warn: (message: string) => void = (message) => console.error(message),
): ReadonlySet<ToolsetName> | null {
  if (raw === undefined || raw.trim() === "") return null;
  const known = new Set<ToolsetName>();
  for (const name of raw.split(",").map((part) => part.trim()).filter(Boolean)) {
    if ((TOOLSET_NAMES as readonly string[]).includes(name)) {
      known.add(name as ToolsetName);
    } else {
      warn(`[POB_TOOLSETS] Unknown tool group "${name}" ignored. Known groups: ${TOOLSET_NAMES.join(", ")}`);
    }
  }
  if (known.size === 0) {
    warn("[POB_TOOLSETS] No known tool groups set; advertising the default set instead");
    return null;
  }
  return known;
}

export interface AdvertisedToolsOptions {
  luaEnabled: boolean;
  tradeEnabled: boolean;
  weightedAvailable: boolean;
  toolsets: ReadonlySet<ToolsetName> | null;
}

export function advertisedTools(options: AdvertisedToolsOptions): ToolSchema[] {
  const { luaEnabled, tradeEnabled, weightedAvailable, toolsets } = options;
  const on = (group: ToolsetName) => toolsets === null || toolsets.has(group);
  const tools: ToolSchema[] = [];

  if (on("base")) tools.push(...getToolSchemas());
  if (luaEnabled) {
    if (on("lua")) tools.push(...getLuaToolSchemas());
    if (on("config")) tools.push(...getConfigToolSchemas());
    if (on("buildGoals")) tools.push(...getBuildGoalsToolSchemas());
  }
  if (on("optimization")) tools.push(...getOptimizationToolSchemas());
  if (on("validation")) tools.push(...getValidationToolSchemas());
  if (on("export")) tools.push(...getExportToolSchemas());
  if (on("skillGem")) tools.push(...getSkillGemToolSchemas());
  if (tradeEnabled && on("trade")) {
    tools.push(...getTradeToolSchemas().filter((tool) => tool.name !== "find_weighted_trade_items" || weightedAvailable));
  }
  if (on("poeNinja")) tools.push(...getPoeNinjaToolSchemas());

  return tools;
}

export function toolsetBlockMessage(toolName: string, toolsets: ReadonlySet<ToolsetName> | null | undefined): string | null {
  if (!toolsets) return null;
  const group = groupByTool.get(toolName);
  if (group === undefined || toolsets.has(group)) return null;
  return `Tool ${toolName} is in the "${group}" tool group, which is not enabled. ` +
    `Add "${group}" to POB_TOOLSETS (currently: ${[...toolsets].join(",")}) to use it.`;
}
