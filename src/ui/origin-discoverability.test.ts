import { describe, expect, it } from 'vitest';
import { DICTIONARIES, type LocaleCode } from '../i18n';
import { TOOLS } from '../tools/registry';
import {
  ORIGIN_CATALOGUE,
  ORIGIN_STUDIOS,
  ORIGIN_SUBGROUPS,
  matchToolsForFiles,
  resolveDeepLinkToolId
} from './origin-dashboard';

const LOCALES: LocaleCode[] = ['en', 'ja', 'ko', 'zh-CN', 'ar', 'fr', 'es'];

describe('PR 1: Tool discoverability, sub-groups, wildcard drop & deep links', () => {
  it('maps all 93 tools to a valid subgroup inside their studio (Rule of 8: max 8 tools per subgroup)', () => {
    const real = ORIGIN_CATALOGUE.filter(e => e.kind === 'tool');
    expect(real).toHaveLength(93);
    expect(TOOLS).toHaveLength(93);
    expect(ORIGIN_STUDIOS).toHaveLength(6);
    expect(ORIGIN_SUBGROUPS).toHaveLength(18);

    const subgroupById = new Map(ORIGIN_SUBGROUPS.map(sg => [sg.id, sg]));
    const counts = new Map<string, number>();

    for (const entry of real) {
      const sg = subgroupById.get(entry.subgroup);
      expect(sg, `Unknown subgroup "${entry.subgroup}" on "${entry.toolId}"`).toBeDefined();
      expect(sg?.studio, `Subgroup "${entry.subgroup}" studio mismatch on "${entry.toolId}"`).toBe(entry.studio);
      counts.set(entry.subgroup, (counts.get(entry.subgroup) ?? 0) + 1);
    }

    for (const sg of ORIGIN_SUBGROUPS) {
      const n = counts.get(sg.id) ?? 0;
      expect(n, `Subgroup "${sg.id}" should not be empty`).toBeGreaterThanOrEqual(1);
      expect(n, `Subgroup "${sg.id}" violates Rule of 8`).toBeLessThanOrEqual(8);
    }
  });

  it('includes wildcard (*) tools in Smart Drop ranked strictly after exact extension matches', () => {
    const pdf = new File(['%PDF-1.4'], 'report.pdf', { type: 'application/pdf' });
    const pdfMatches = matchToolsForFiles([pdf], 30);
    const pdfIds = pdfMatches.map(t => t.id);

    expect(pdfIds).toContain('aes-file-encrypt');
    expect(pdfIds).toContain('hash-gen');

    const lastExactIdx = Math.max(
      ...pdfMatches.map((t, i) => (t.accepts.includes('*') ? -1 : i))
    );
    const firstWildIdx = pdfMatches.findIndex(t => t.accepts.includes('*'));
    expect(firstWildIdx).toBeGreaterThan(lastExactIdx);

    const binA = new File([new Uint8Array([1, 2, 3])], 'a.bin');
    const binB = new File([new Uint8Array([1, 2, 4])], 'b.bin');
    const singleBinMatches = matchToolsForFiles([binA], 10).map(t => t.id);
    expect(singleBinMatches).toContain('aes-file-encrypt');
    expect(singleBinMatches).toContain('hash-gen');

    const pairBinMatches = matchToolsForFiles([binA, binB], 10).map(t => t.id);
    expect(pairBinMatches).toContain('binary-compare');
    expect(pairBinMatches).not.toContain('aes-file-encrypt');
  });

  it('parses ?tool=<id> query strings and preserves #tool=<id> hash precedence', () => {
    expect(resolveDeepLinkToolId('', '?tool=pdf-comparison')).toBe('pdf-comparison');
    expect(resolveDeepLinkToolId('', '?foo=bar&tool=image-upscaler')).toBe('image-upscaler');
    expect(resolveDeepLinkToolId('#tool=merge-pdfs', '?tool=pdf-comparison')).toBe('merge-pdfs');
    expect(resolveDeepLinkToolId('#view=tools', '?tool=pdf-comparison')).toBe('pdf-comparison');
    expect(resolveDeepLinkToolId('', '')).toBeNull();
    expect(resolveDeepLinkToolId('', '?tool=invalid!name')).toBeNull();
    expect(resolveDeepLinkToolId('', '?tool=')).toBeNull();
  });

  it('has 100% 7-locale parity and non-empty values for all subgroup and studio toggle keys', () => {
    const requiredKeys = [
      'origin.studio.security.tagline',
      'origin.studio.collapse',
      'origin.studio.expand',
      'origin.subgroup.aria',
      'origin.subgroup.all',
      ...ORIGIN_SUBGROUPS.map(sg => sg.labelKey)
    ];

    for (const locale of LOCALES) {
      const dict = DICTIONARIES[locale] as Record<string, string>;
      for (const key of requiredKeys) {
        expect(dict[key]?.trim().length ?? 0, `Missing/empty "${key}" in ${locale}`).toBeGreaterThan(0);
      }
      // Security tagline should reflect broader scope than PII masking alone
      expect(dict['origin.studio.security.tagline']).not.toBe(
        'Mask sensitive email, phone, and ID patterns locally.'
      );
    }
  });
});
