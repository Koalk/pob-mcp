import type { ToolSchema } from "./toolSchemas.js";

interface InstructionSentence {
  text: string;
  requires: string[];
}

const SENTENCES: InstructionSentence[] = [
  { text: "Path of Building build tools.", requires: [] },
  { text: "Cheapest first: list_builds, then get_build_stats for saved values.", requires: ["list_builds", "get_build_stats"] },
  { text: "lua_load_build returns a summary (life, DPS, EHP, resistances, top issues), so do not follow it with lua_get_stats unless a needed field is missing.", requires: ["lua_load_build", "lua_get_stats"] },
  { text: "Use lua_get_stats category='offense' or 'defense' for detail; 'all' is a capped summary.", requires: ["lua_get_stats"] },
  { text: "export_full_stats is the only dump of every calculated stat.", requires: ["export_full_stats"] },
  { text: "Test a change with lua_simulate before mutating, since it writes nothing.", requires: ["lua_simulate"] },
  { text: "Apply several edits atomically with batch_modify.", requires: ["batch_modify"] },
  { text: "Change passives with update_tree_delta, not a lua_get_tree and lua_set_tree round trip.", requires: ["update_tree_delta", "lua_get_tree", "lua_set_tree"] },
  { text: "Judge defences with analyze_defenses, not TotalEHP alone.", requires: ["analyze_defenses"] },
  { text: "set_config rejects a value outside an option's accepted set rather than ignoring it, so read its output.", requires: ["set_config"] },
];

export function buildInstructions(tools: ToolSchema[]): string {
  const advertised = new Set(tools.map((tool) => tool.name));
  return SENTENCES
    .filter((sentence) => sentence.requires.every((name) => advertised.has(name)))
    .map((sentence) => sentence.text)
    .join(" ");
}
