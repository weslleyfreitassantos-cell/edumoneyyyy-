import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { validateLanguageAudioManifest } from './validate-audio-manifest.mjs';

const temporaryRoots = [];

afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function createAudioRoot() {
  const root = await mkdtemp(join(tmpdir(), 'tec-language-audio-'));
  temporaryRoots.push(root);
  const audioBytes = Buffer.from('reviewed audio fixture');
  await writeFile(join(root, 'hello.mp3'), audioBytes);
  return { root, audioBytes };
}

function manifestFor(audioBytes, overrides = {}) {
  return {
    schemaVersion: 1,
    assets: [{
      locale: 'en-US', text: 'Hello', voice: 'en-us-voice-a', path: 'hello.mp3',
      sha256: createHash('sha256').update(audioBytes).digest('hex'),
      source: 'https://example.org/source', license: { name: 'CC-BY-4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
      status: 'DRAFT', ...overrides,
    }],
  };
}

describe('language audio manifest validation', () => {
  it('accepts an intact, attributed local audio batch without auto-approving drafts', async () => {
    const { root, audioBytes } = await createAudioRoot();
    const report = await validateLanguageAudioManifest(manifestFor(audioBytes), { mediaRoot: root });

    expect(report.errors).toEqual([]);
    expect(report.assetCount).toBe(1);
    expect(report.draftCount).toBe(1);
    expect(report.approvedCount).toBe(0);
  });

  it('rejects unsafe paths, checksum mismatches, duplicate keys, and missing provenance', async () => {
    const { root, audioBytes } = await createAudioRoot();
    const asset = manifestFor(audioBytes).assets[0];
    const report = await validateLanguageAudioManifest({
      schemaVersion: 1,
      assets: [
        { ...asset, path: '../outside.mp3', sha256: '0'.repeat(64), source: '', license: { name: '', url: '' } },
        { ...asset },
        { ...asset, sha256: '0'.repeat(64) },
      ],
    }, { mediaRoot: root });

    expect(report.errors.map((error) => error.code)).toEqual(expect.arrayContaining([
      'UNSAFE_PATH', 'MISSING_SOURCE', 'MISSING_LICENSE', 'CHECKSUM_MISMATCH', 'DUPLICATE_ASSET',
    ]));
  });
});
