import { describe, it, expect, beforeEach, jest } from '@jest/globals';

const BOOTSTRAP = 'Init Test';
interface FakeBridge {
  alive: boolean;
  userBuild: boolean;
  start: jest.Mock<() => Promise<void>>;
  stop: jest.Mock<() => Promise<void>>;
  isAlive: jest.Mock<() => boolean>;
  loadBuildXml: jest.Mock<(xml: string, name: string) => Promise<object>>;
  getBuildInfo: jest.Mock<() => Promise<{ name: string }>>;
  holdsUserBuild: jest.Mock<() => boolean>;
}
const bridges: FakeBridge[] = [];
function makeBridge(): FakeBridge {
  const bridge: FakeBridge = {
    alive: true,
    userBuild: false,
    start: jest.fn(async () => {}),
    stop: jest.fn(async () => {}),
    isAlive: jest.fn(() => bridge.alive),
    loadBuildXml: jest.fn(async (_xml: string, name: string) => {
      bridge.userBuild = name !== BOOTSTRAP;
      return {};
    }),
    getBuildInfo: jest.fn(async () => ({ name: bridge.userBuild ? 'Mirage' : BOOTSTRAP })),
    holdsUserBuild: jest.fn(() => bridge.userBuild),
  };
  bridges.push(bridge);
  return bridge;
}

jest.mock('../../src/pobLuaBridge.js', () => ({
  PoBLuaApiClient: jest.fn().mockImplementation(() => makeBridge()),
}));

import { LuaClientManager } from '../../src/server/luaClientManager.js';
import { handleLuaGetBuildInfo, handleLuaLoadBuild, handleLuaNewBuild, handleLuaImportCode } from '../../src/handlers/luaHandlers.js';

function currentBridge(manager: LuaClientManager): FakeBridge {
  return manager.getClient() as unknown as FakeBridge;
}

describe('LuaClientManager build guards', () => {
  beforeEach(() => {
    bridges.length = 0;
  });

  it('reports the lost build to a read after a user build was stopped', async () => {
    const manager = new LuaClientManager(true);
    await manager.ensureClient();
    await currentBridge(manager).loadBuildXml('<PathOfBuilding/>', 'Mirage');

    await manager.stopClient();

    await expect(manager.ensureClient()).rejects.toThrow(/previously loaded build was lost.*lua_load_build/);
  });

  it('lets a build-replacing call succeed straight after a user build was stopped', async () => {
    const manager = new LuaClientManager(true);
    await manager.ensureClient();
    await currentBridge(manager).loadBuildXml('<PathOfBuilding/>', 'Mirage');
    await manager.stopClient();

    await expect(manager.ensureClient({ replacesBuild: true })).resolves.toBeUndefined();
  });

  it('clears the lost-build state when a build-replacing call consumes it', async () => {
    const manager = new LuaClientManager(true);
    await manager.ensureClient();
    await currentBridge(manager).loadBuildXml('<PathOfBuilding/>', 'Mirage');
    await manager.stopClient();
    await manager.ensureClient({ replacesBuild: true });

    await expect(manager.ensureClient()).resolves.toBeUndefined();
  });

  it('reports the lost build to a read only once', async () => {
    const manager = new LuaClientManager(true);
    await manager.ensureClient();
    await currentBridge(manager).loadBuildXml('<PathOfBuilding/>', 'Mirage');
    await manager.stopClient();
    await expect(manager.ensureClient()).rejects.toThrow(/build was lost/);

    await expect(manager.ensureClient()).resolves.toBeUndefined();
  });

  it('reports the lost build when the bridge had already died before the stop', async () => {
    const manager = new LuaClientManager(true);
    await manager.ensureClient();
    await currentBridge(manager).loadBuildXml('<PathOfBuilding/>', 'Mirage');
    currentBridge(manager).alive = false;

    await manager.stopClient();

    await expect(manager.ensureClient()).rejects.toThrow(/previously loaded build was lost/);
  });

  it('does not report a lost build when only the bootstrap build was loaded', async () => {
    const manager = new LuaClientManager(true);
    await manager.ensureClient();

    await manager.stopClient();

    await expect(manager.ensureClient()).resolves.toBeUndefined();
  });
});

describe('Lua build tool wiring', () => {
  function luaClient() {
    return {
      newBuild: jest.fn(async () => ({ ok: true })),
      loadBuildXml: jest.fn(async () => ({ ok: true })),
      importCode: jest.fn(async () => ({ ok: true })),
      getBuildInfo: jest.fn(async () => ({ name: 'Mirage' })),
      listSpecs: jest.fn(async () => ({ specs: [] })),
      listItemSets: jest.fn(async () => ({ itemSets: [] })),
    };
  }

  it('asks for a build-replacing ensure in lua_new_build, lua_load_build and lua_import_code', async () => {
    const ensureLuaClient = jest.fn(async (_options?: unknown) => {});
    const client = luaClient();
    const context = {
      pobDirectory: '/builds',
      luaEnabled: true,
      getLuaClient: () => client,
      ensureLuaClient,
      stopLuaClient: async () => {},
    } as unknown as Parameters<typeof handleLuaNewBuild>[0];

    await handleLuaNewBuild(context);
    await handleLuaLoadBuild(context, undefined, '<PathOfBuilding/>', 'Mirage');
    await handleLuaImportCode(context, 'eJzLKskvSlWwBQAJ', 'Mirage');

    expect(ensureLuaClient.mock.calls).toEqual([
      [{ replacesBuild: true }],
      [{ replacesBuild: true }],
      [{ replacesBuild: true }],
    ]);
  });

  it('asks for a plain ensure in a read tool, so it still reports a lost build', async () => {
    const ensureLuaClient = jest.fn(async (_options?: unknown) => {});
    const context = {
      pobDirectory: '/builds',
      luaEnabled: true,
      getLuaClient: () => luaClient(),
      ensureLuaClient,
      stopLuaClient: async () => {},
    } as unknown as Parameters<typeof handleLuaGetBuildInfo>[0];

    await handleLuaGetBuildInfo(context);

    expect(ensureLuaClient).toHaveBeenCalledWith();
  });
});
