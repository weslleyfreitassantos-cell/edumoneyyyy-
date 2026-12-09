import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { validateLanguageAudioManifest } from './validate-audio-manifest.mjs';
import { generateAudioCandidateBatch } from './generate-audio-candidates.mjs';

const outputDirs = [];
afterEach(async () => {
  await Promise.all(outputDirs.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

async function temporaryDirectory() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'tec-language-audio-'));
  outputDirs.push(directory);
  return directory;
}

describe('local language audio candidate pipeline', () => {
  it('deduplicates a small batch, records per-voice license, and passes the manifest integrity validator as DRAFT', async () => {
    const outputDir = await temporaryDirectory();
    const provider = {
      id: 'test-local-adapter', version: '1',
      generate: vi.fn(async ({ text, locale }) => ({
        bytes: Buffer.from(`audio:${locale}:${text}`), format: 'wav', voice: `${locale}-test-voice`,
        source: 'https://example.test/model-card', license: { name: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
      })),
    };
    const result = await generateAudioCandidateBatch({
      requests: [{ locale: 'en-US', text: 'Hello there' }, { locale: 'en-US', text: '  hello   there ' }],
      provider,
      outputDir,
    });

    expect(result.generatedCount).toBe(1);
    expect(result.manifest.assets[0]).toMatchObject({ locale: 'en-US', text: 'Hello there', status: 'DRAFT', license: { name: 'CC0 1.0' } });
    await expect(validateLanguageAudioManifest(result.manifest, { mediaRoot: outputDir })).resolves.toMatchObject({ errors: [], assetCount: 1, draftCount: 1, approvedCount: 0 });
    await expect(readFile(path.join(outputDir, result.manifest.assets[0].path))).resolves.toBeTruthy();
    expect(provider.generate).toHaveBeenCalledOnce();
  });

  it('rejects missing model/voice licensing and never writes an approved asset', async () => {
    const outputDir = await temporaryDirectory();
    await expect(generateAudioCandidateBatch({
      requests: [{ locale: 'ja-JP', text: 'こんにちは' }],
      provider: { id: 'local-model', version: 'v1', generate: async () => ({ bytes: Buffer.from('audio'), format: 'wav', voice: 'ja-voice', source: 'https://example.test/model' }) },
      outputDir,
    })).rejects.toThrow('Each voice result requires a named license');
  });

  it('limits batch size and refuses to replace an existing manifest', async () => {
    const outputDir = await temporaryDirectory();
    const provider = { id: 'local', version: '1', generate: vi.fn() };
    const requests = Array.from({ length: 51 }, (_, index) => ({ locale: 'fr-FR', text: `mot ${index}` }));
    await expect(generateAudioCandidateBatch({ requests, provider, outputDir })).rejects.toThrow('at most 50');
    await generateAudioCandidateBatch({ requests: [], provider, outputDir });
    await expect(generateAudioCandidateBatch({ requests: [], provider, outputDir })).rejects.toThrow('Refusing to overwrite existing candidate manifest');
  });
});
