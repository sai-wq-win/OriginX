import { describe, expect, it } from 'vitest';
import { DICTIONARIES, type LocaleCode } from '../i18n';
import { getToolById, TOOLS } from '../tools/registry';
import { rankRelatedTools, shouldShowInlineFileDropzone } from './panel';

const LOCALES: LocaleCode[] = ['en', 'ja', 'ko', 'zh-CN', 'ar', 'fr', 'es'];

describe('PR 2: Editing space helpers', () => {
  it('shows inline 0-file dropzone only for file-only needs:0 tools (not pasteable text tools)', () => {
    const fileOnlyIds = [
      'image-upscaler',
      'favicon-generator',
      'sprite-sheet-generator',
      'color-blindness-simulator',
      'image-metadata-inspector',
      'image-rotate-flip'
    ];
    for (const id of fileOnlyIds) {
      const tool = getToolById(id);
      expect(tool, id).toBeDefined();
      expect(shouldShowInlineFileDropzone(tool!), `${id} should show inline dropzone`).toBe(true);
    }

    const textTools = ['sql-formatter', 'xml-formatter', 'json-query', 'qr-studio', 'hash-gen', 'html-to-markdown'];
    for (const id of textTools) {
      const tool = getToolById(id);
      expect(tool, id).toBeDefined();
      expect(shouldShowInlineFileDropzone(tool!), `${id} should keep live text workspace`).toBe(false);
    }
  });

  it('ranks related tools by ORIGIN_CATALOGUE subgroup first, then studio', () => {
    const upscaler = getToolById('image-upscaler')!;
    const related = rankRelatedTools(upscaler, TOOLS, 4).map(t => t.id);
    // Same subgroup (img-edit): photo-studio, img-resize, img-crop, image-rotate-flip
    expect(related).toContain('img-resize');
    expect(related).toContain('photo-studio');
    expect(related.every(id => !['sql-formatter', 'jwt-decode', 'hash-gen'].includes(id))).toBe(true);
  });

  it('has 100% 7-locale parity for PR 2 panel keys', () => {
    const keys = ['panel.copySuccess', 'panel.splitterAria', 'panel.resetOptions'];
    for (const locale of LOCALES) {
      const dict = DICTIONARIES[locale] as Record<string, string>;
      for (const k of keys) {
        expect(dict[k]?.trim().length ?? 0, `Missing "${k}" in ${locale}`).toBeGreaterThan(0);
      }
    }
  });
});
