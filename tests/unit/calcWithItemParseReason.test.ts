import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import fs from 'fs';
import path from 'path';
import { PoBLuaApiClient } from '../../src/pobLuaBridge.js';
import { resolveLuaCommand } from '../../src/utils/luaCommand.js';

const withPoB = process.env.POB_PATH ? describe : describe.skip;

const BAD_ITEM = [
  'Rarity: RARE',
  'Doom Coil',
  'Leather Vest',
  'Item Level: 84',
  'Quality: 20',
  'LevelReq: 72',
  'Implicits: 0',
  '+50% to Cold Resistance',
].join('\n');

withPoB('calc_with reports why an item will not parse', () => {
  let client: PoBLuaApiClient;

  beforeAll(async () => {
    const bridge = path.resolve(__dirname, '../../lua/vanilla_stdio_bridge.lua');
    const launch = resolveLuaCommand(process.env, [bridge]);
    client = new PoBLuaApiClient({
      cwd: process.env.POB_PATH,
      cmd: launch.cmd,
      args: launch.args,
      env: { POB_API_STDIO: '0' },
      timeoutMs: 60_000,
    });
    await client.start();
    const xml = fs.readFileSync(path.resolve(__dirname, '../fixtures/occ-vortex.xml'), 'utf8');
    await client.loadBuildXml(xml, 'calc-with-parse-reason');
  }, 90_000);

  afterAll(async () => {
    await client?.stop();
  });

  it('names the parse failure rather than a bare "failed to parse item"', async () => {
    const error = await client
      .calcWith({ repItem: BAD_ITEM, repSlotName: 'Body Armour' })
      .then(() => null, (err: Error) => err);
    expect(error?.message).toBe('failed to parse item: no recognised base type');
  }, 60_000);
});
