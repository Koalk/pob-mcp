import { describe, it, expect } from '@jest/globals';
import { handleGetNearbyNodes } from '../../src/handlers/treeHandlers.js';
import { getToolSchemas } from '../../src/server/toolSchemas.js';

const maxDistanceSchema = () => {
  const tool = getToolSchemas().find((t) => t.name === 'get_nearby_nodes');
  return (tool!.inputSchema as { properties: Record<string, { default?: number; maximum?: number }> })
    .properties.max_distance;
};

const searchedDistance = async (maxDistance?: number) => {
  const seen: number[] = [];
  const context = {
    buildService: {
      readBuild: async () => { throw new Error('no build file'); },
      parseAllocatedNodes: () => [],
      extractBuildVersion: () => '3_26',
    },
    treeService: {
      getTreeData: async () => ({ nodes: new Map() }),
      findNearbyNodes: (_allocated: unknown, _tree: unknown, distance: number) => {
        seen.push(distance);
        return [];
      },
    },
    getLuaClient: () => ({
      getTree: async () => ({ nodes: [1], treeVersion: '3_26' }),
    }),
  } as unknown as Parameters<typeof handleGetNearbyNodes>[0];
  await handleGetNearbyNodes(context, undefined, maxDistance);
  return seen[0];
};

describe('get_nearby_nodes max_distance', () => {
  it('searches 5 nodes out when omitted, matching the schema default', async () => {
    expect(maxDistanceSchema().default).toBe(5);
    expect(await searchedDistance()).toBe(5);
  });

  it('caps max_distance at the schema maximum of 8', async () => {
    expect(maxDistanceSchema().maximum).toBe(8);
    expect(await searchedDistance(50)).toBe(8);
  });

  it('passes a distance within the cap through unchanged', async () => {
    expect(await searchedDistance(4)).toBe(4);
  });
});
