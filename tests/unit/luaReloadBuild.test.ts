import { describe, it, expect, beforeEach } from '@jest/globals';

const readFile = jest.fn(async (..._args: unknown[]) => '<?xml version="1.0"?><PathOfBuilding/>');
jest.mock('fs/promises', () => ({ __esModule: true, default: { readFile } }));

import { handleLuaReloadBuild } from '../../src/handlers/luaHandlers.js';

describe('handleLuaReloadBuild', () => {
  const loadBuildXml = jest.fn(async (..._args: unknown[]) => ({}));

  const context = {
    pobDirectory: '/builds',
    getLuaClient: () => ({ loadBuildXml, getBuildInfo: async () => ({ name: 'whatever' }) }),
    ensureLuaClient: async () => {},
  } as unknown as Parameters<typeof import('../../src/handlers/luaHandlers.js').handleLuaReloadBuild>[0];

  beforeEach(() => {
    readFile.mockClear();
    loadBuildXml.mockClear();
  });

  it('appends the suffix when the name lacks one', async () => {
    await handleLuaReloadBuild(context, 'Luminary');

    expect(readFile).toHaveBeenCalledTimes(1);
    expect(String(readFile.mock.calls[0][0])).toBe('/builds/Luminary.xml');
  });

  // The suffix check has to be case-insensitive, matching buildFileName and the
  // display-name strip on the next line. A case-sensitive endsWith produces
  // "Luminary.XML.xml", which then fails to read.
  it('treats an uppercase suffix as already present', async () => {
    await handleLuaReloadBuild(context, 'Luminary.XML');

    expect(String(readFile.mock.calls[0][0])).toBe('/builds/Luminary.XML');
  });

  it('asks for a build-replacing ensure when a build name is given', async () => {
    const ensureLuaClient = jest.fn(async (_options?: unknown) => {});
    await handleLuaReloadBuild({ ...context, ensureLuaClient } as typeof context, 'Luminary');

    expect(ensureLuaClient).toHaveBeenCalledWith({ replacesBuild: true });
  });

  it('asks for a plain ensure when reloading the live build, which reads its name', async () => {
    const ensureLuaClient = jest.fn(async (_options?: unknown) => {});
    await expect(handleLuaReloadBuild({ ...context, ensureLuaClient, getLuaClient: () => ({ loadBuildXml, getBuildInfo: async () => undefined }) } as unknown as typeof context, undefined)).rejects.toThrow();

    expect(ensureLuaClient).toHaveBeenCalledWith(undefined);
  });

  it('strips the suffix for the name handed to the bridge', async () => {
    await handleLuaReloadBuild(context, 'Luminary.XML');

    expect(loadBuildXml).toHaveBeenCalledWith(expect.any(String), 'Luminary', '/builds/Luminary.XML');
  });
});
