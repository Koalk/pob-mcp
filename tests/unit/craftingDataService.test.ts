import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import { formatBaseSlug, parsePoedbText, fetchBaseModData } from '../../src/services/craftingDataService';

describe('formatBaseSlug', () => {
  it('replaces spaces with underscores', () => {
    expect(formatBaseSlug('Hubris Circlet')).toBe('Hubris_Circlet');
  });

  it('handles single word bases', () => {
    expect(formatBaseSlug('Helmet')).toBe('Helmet');
  });

  it('handles apostrophes', () => {
    expect(formatBaseSlug("Soldier's Helmet")).toBe("Soldier's_Helmet");
  });
});

describe('parsePoedbText', () => {
  it('includes text content from HTML body', () => {
    const html = '<h2>Fossil</h2><p>Aberrant Fossil - removes lightning mods</p>';
    const result = parsePoedbText(html, 'Hubris Circlet');
    expect(result).toContain('Aberrant');
  });

  it('drops site navigation and footer, keeps the item block', () => {
    const result = parsePoedbText(POEDB_PAGE, 'Hubris Circlet');
    expect(result).not.toContain('Update cookie preferences');
    expect(result).not.toContain('Skill Gems');
    expect(result).not.toContain('Copyright');
    expect(result).not.toContain('CC BY-NC-SA');
    expect(result).toContain('Energy Shield');
    expect(result).toContain('Requires Level');
    expect(result).toContain('Metadata/Items/Armours/Helmets/HelmetInt11');
  });

  it('returns base name in output', () => {
    const result = parsePoedbText('<html>some content</html>', 'Hubris Circlet');
    expect(result).toContain('Hubris Circlet');
  });
});

const POEDB_PAGE = `<!DOCTYPE html><html><head><title>Hubris Circlet - PoEDB, Path of Exile Wiki</title>
<script>window.dataLayer = [];</script><style>.nav{color:red}</style></head>
<body>
<nav>
<a>Update cookie preferences</a><a>PoE DB</a><a>Item</a><a>Vendor Recipes</a><a>Gem</a>
<a>Skill Gems</a><a>Support Gems</a><a>Modifiers</a><a>Keywords</a><a>Oil</a><a>Metamods</a>
<a>Passive Skill Tree</a><a>Maps</a><a>Patreon</a><a>PoE2 DB</a><a>TW 繁體中文</a><a>CN 简体中文</a>
<a>US English</a><a>KR 한국어</a><a>RU Русский</a><a>JP Japanese</a><a>FR Français</a><a>DE Deutsch</a>
</nav>
<div class="item-box">
<h1>Hubris Circlet HelmetInt11</h1>
<p>Unique /4</p>
<p>Helmets</p>
<p>Energy Shield:</p><p>80 — 92</p>
<p>Requires Level</p><p>69 ,</p><p>154</p>
<p>BaseType</p><p>Hubris Circlet</p>
<p>Class</p><p>Helmets</p>
<p>Type</p><p>Metadata/Items/Armours/Helmets/HelmetInt11</p>
</div>
<footer>
<p>Wikis Content is available under</p><p>CC BY-NC-SA 3.0</p>
<p>Sites</p><p>poedb.tw</p><p>tlidb.com</p><p>News</p><p>GGG Tracker</p><p>Privacy</p><p>Disclaimers</p>
<p>Copyright &copy; 2014-2026 PoEDB.</p>
</footer>
</body></html>`;

describe('fetchBaseModData', () => {
  let fetchSpy: jest.SpiedFunction<typeof fetch>;

  beforeEach(() => {
    fetchSpy = jest.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it('returns CraftingBaseData on success', async () => {
    fetchSpy.mockResolvedValue(new Response('<html><body>some mod data</body></html>', { status: 200 }));

    const result = await fetchBaseModData('Hubris Circlet');
    expect(result.base).toBe('Hubris Circlet');
    expect(result.poedbUrl).toContain('Hubris_Circlet');
    expect(result.modText).toContain('Hubris Circlet');
  });

  it('throws on non-OK response', async () => {
    fetchSpy.mockResolvedValue(new Response('not found', { status: 404 }));

    await expect(fetchBaseModData('Fake Base')).rejects.toThrow('404');
  });

  it('throws with context on network error', async () => {
    fetchSpy.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(fetchBaseModData('Hubris Circlet')).rejects.toThrow('poedb network error for "Hubris Circlet"');
  });
});
