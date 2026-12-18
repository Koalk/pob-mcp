import { describe, it, expect } from '@jest/globals';
import { buildInstructions } from '../../src/server/instructions.js';
import { advertisedTools, allToolSchemas } from '../../src/server/toolsets.js';

const fullest = advertisedTools({ luaEnabled: true, tradeEnabled: true, weightedAvailable: true, toolsets: null });
const defaults = advertisedTools({ luaEnabled: false, tradeEnabled: false, weightedAvailable: false, toolsets: null });
const mentioned = (text: string) => text.match(/\b[a-z]+(?:_[a-z0-9]+)+\b/g) ?? [];

describe('server instructions', () => {
  it('stays under 800 characters in the fullest configuration', () => {
    const text = buildInstructions(fullest);
    expect(text.length).toBeGreaterThan(0);
    expect(text.length).toBeLessThanOrEqual(800);
  });

  it('names only tools that exist', () => {
    const known = new Set(allToolSchemas().map((tool) => tool.name));
    for (const tools of [fullest, defaults]) {
      for (const name of mentioned(buildInstructions(tools))) {
        expect(known.has(name)).toBe(true);
      }
    }
  });

  it('names only tools advertised in the same configuration', () => {
    const advertised = new Set(fullest.map((tool) => tool.name));
    for (const name of mentioned(buildInstructions(fullest))) {
      expect(advertised.has(name)).toBe(true);
    }
  });

  it('omits Lua guidance when no Lua tools are advertised', () => {
    const text = buildInstructions(defaults);
    expect(mentioned(text)).toEqual(['list_builds', 'get_build_stats', 'analyze_defenses']);
    expect(text).not.toMatch(/lua_/);
  });

  it('keeps the lua_load_build summary rule with the Lua tools that rule names', () => {
    expect(buildInstructions(fullest)).toMatch(/lua_load_build returns a summary.*do not follow it with lua_get_stats/);
  });
});
