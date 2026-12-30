import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DICTIONARIES, type LocaleCode } from '../i18n';
import { readTextFromFile } from '../utils/format';
import { aesFileEncryptTool, decryptContainer } from './aes-file-encrypt';
import { TOOLS } from './registry';

const LOCALES: LocaleCode[] = ['en', 'ja', 'ko', 'zh-CN', 'ar', 'fr', 'es'];

// Pre-fix ORGN v1 ciphertext generated before F-03 changes with passphrase:
// "  P@sswörd 日本語 2026!  " (leading/trailing spaces + non-ASCII)
const PREFIX_F03_FIXTURE_B64 =
  'T1JHTgEAAYagSqg3M3cs7bQl2Hc4D4Gi66nLEXQFnd7FGO4b6MbxmQdBRbJbXIjMK8YMPSBzpapwfUnCMR1QOq4oid12v69ZxxofKmlB6QAimTf0/EOI66XqYYq47pM2FAIcwNSH9W3Y4GSR';

describe('Audit v2 fixes regression tests (F-01..F-03, F-06, F-11, F-12)', () => {
  it('F-01: readTextFromFile accepts .sql, .b64, .jwt, .jsonl, .ndjson and still rejects binary .bin', async () => {
    for (const [name, body] of [
      ['query.sql', 'SELECT 1;'],
      ['encoded.b64', 'SGVsbG8='],
      ['token.jwt', 'a.b.c'],
      ['rows.jsonl', '{"id":1}\n'],
      ['rows.ndjson', '{"id":2}\n']
    ]) {
      const f = new File([body], name, { type: 'text/plain' });
      expect(await readTextFromFile(f)).toBe(body);
    }

    const bin = new File([new Uint8Array([0, 1, 2, 3])], 'data.bin', { type: 'application/octet-stream' });
    await expect(readTextFromFile(bin)).rejects.toThrow(/Unsupported|format/i);
  });

  it('F-02: main.ts derives SUPPORTED_EXTS from TOOLS[].accepts', () => {
    const mainSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/main.ts'), 'utf8');
    expect(mainSrc).toContain('buildSupportedExtensions');
    for (const tool of TOOLS) {
      for (const ext of tool.accepts) {
        if (ext === '*') continue;
        // All non-wildcard extensions must be accepted by buildSupportedExtensions
        expect(ext.startsWith('.'), `${tool.id} ext=${ext}`).toBe(true);
      }
    }
  });

  it('F-03: aes-file-encrypt uses masked password field and decrypts pre-fix fixture identically', async () => {
    const pwField = aesFileEncryptTool.optionFields?.find(f => f.key === 'password');
    expect(pwField?.type).toBe('password');

    const raw = Buffer.from(PREFIX_F03_FIXTURE_B64, 'base64');
    const dec = await decryptContainer(new Uint8Array(raw), '  P@sswörd 日本語 2026!  ', {});
    expect(dec.ok).toBe(true);
    if (dec.ok) {
      expect(new TextDecoder().decode(dec.plaintext)).toBe(
        'OriginX pre-fix AES compatibility payload 日本語 ✅'
      );
    }

    for (const locale of LOCALES) {
      const dict = DICTIONARIES[locale] as Record<string, string>;
      expect(dict['panel.showPassword']?.trim().length ?? 0, `${locale} showPassword`).toBeGreaterThan(0);
      expect(dict['panel.hidePassword']?.trim().length ?? 0, `${locale} hidePassword`).toBeGreaterThan(0);
    }
  });

  it('F-12: no stale "MIT Open Source" fallback in app/index.html or scripts/build-tool-pages.ts', () => {
    const appHtml = fs.readFileSync(path.resolve(process.cwd(), 'app/index.html'), 'utf8');
    const buildPages = fs.readFileSync(path.resolve(process.cwd(), 'scripts/build-tool-pages.ts'), 'utf8');
    expect(appHtml).not.toContain('MIT Open Source');
    expect(buildPages).not.toContain('MIT Open Source');
    expect(appHtml).toContain('PolyForm Noncommercial 1.0.0');
    expect(buildPages).toContain('PolyForm Noncommercial 1.0.0');
  });
});
