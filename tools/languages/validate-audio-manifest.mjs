import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const SUPPORTED_LOCALES = new Set(['en-US', 'es-ES', 'ko-KR', 'fr-FR', 'de-DE', 'it-IT', 'ja-JP', 'zh-CN']);
const AUDIO_EXTENSIONS = new Set(['.mp3', '.m4a', '.ogg', '.wav', '.webm']);
const SHA256_PATTERN = /^[a-f0-9]{64}$/i;

function isHttpsUrl(value) {
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
}

function normalizedAssetKey(asset) {
  let text = String(asset.text ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
  try { text = text.toLocaleLowerCase(asset.locale); } catch { text = text.toLowerCase(); }
  return `${String(asset.locale ?? '').toLowerCase()}|${String(asset.voice ?? '').trim().toLowerCase()}|${text}`;
}

export async function validateLanguageAudioManifest(manifest, { mediaRoot }) {
  const errors = [];
  const seen = new Set();
  const assets = Array.isArray(manifest?.assets) ? manifest.assets : [];
  const root = resolve(mediaRoot);
  const report = {
    errors,
    assetCount: assets.length,
    approvedCount: 0,
    draftCount: 0,
  };
  const addError = (index, code, message) => errors.push({ index, code, message });

  if (manifest?.schemaVersion !== 1) addError(null, 'INVALID_SCHEMA_VERSION', 'schemaVersion must be 1.');
  if (!Array.isArray(manifest?.assets)) addError(null, 'INVALID_ASSETS', 'assets must be an array.');

  for (const [index, asset] of assets.entries()) {
    if (!asset || typeof asset !== 'object') {
      addError(index, 'INVALID_ASSET', 'Each asset must be an object.');
      continue;
    }

    if (!SUPPORTED_LOCALES.has(asset.locale)) addError(index, 'UNSUPPORTED_LOCALE', `Unsupported locale: ${asset.locale ?? '(empty)'}.`);
    if (typeof asset.text !== 'string' || !asset.text.trim()) addError(index, 'MISSING_TEXT', 'Asset text is required.');
    if (typeof asset.voice !== 'string' || !asset.voice.trim()) addError(index, 'MISSING_VOICE', 'Voice identifier is required.');
    if (!isHttpsUrl(asset.source)) addError(index, 'MISSING_SOURCE', 'An HTTPS source URL is required.');
    if (!asset.license || typeof asset.license.name !== 'string' || !asset.license.name.trim() || !isHttpsUrl(asset.license.url)) {
      addError(index, 'MISSING_LICENSE', 'License name and HTTPS license URL are required.');
    }
    if (!['DRAFT', 'APPROVED'].includes(asset.status)) addError(index, 'INVALID_REVIEW_STATUS', 'status must be DRAFT or APPROVED.');
    if (asset.status === 'APPROVED') report.approvedCount += 1;
    if (asset.status === 'DRAFT') report.draftCount += 1;

    const key = normalizedAssetKey(asset);
    if (seen.has(key)) addError(index, 'DUPLICATE_ASSET', 'Another asset has the same locale, voice, and text.');
    else seen.add(key);

    if (typeof asset.path !== 'string' || !asset.path.trim()) {
      addError(index, 'MISSING_PATH', 'A local audio path is required.');
      continue;
    }
    const filePath = resolve(root, asset.path);
    const relativePath = relative(root, filePath);
    if (isAbsolute(relativePath) || relativePath === '..' || relativePath.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`)) {
      addError(index, 'UNSAFE_PATH', 'Audio path must remain inside the media root.');
      continue;
    }
    if (!AUDIO_EXTENSIONS.has(extname(filePath).toLowerCase())) addError(index, 'UNSUPPORTED_FORMAT', 'Audio file must use mp3, m4a, ogg, wav, or webm.');
    if (!SHA256_PATTERN.test(String(asset.sha256 ?? ''))) {
      addError(index, 'INVALID_CHECKSUM', 'sha256 must contain 64 hexadecimal characters.');
      continue;
    }

    try {
      const bytes = await readFile(filePath);
      const actual = createHash('sha256').update(bytes).digest('hex');
      if (actual !== asset.sha256.toLowerCase()) addError(index, 'CHECKSUM_MISMATCH', 'Audio file does not match sha256.');
      if (bytes.length === 0) addError(index, 'EMPTY_AUDIO', 'Audio file is empty.');
    } catch {
      addError(index, 'AUDIO_FILE_NOT_FOUND', `Audio file not found: ${asset.path}.`);
    }
  }

  return report;
}

async function runCli() {
  const [manifestArgument, rootArgument] = process.argv.slice(2);
  const manifestPath = resolve(manifestArgument ?? 'content/languages/audio-assets.v1.json');
  const mediaRoot = resolve(rootArgument ?? 'content/languages/audio');
  let manifest;
  try {
    manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  } catch (error) {
    console.error(`Cannot read audio manifest ${manifestPath}: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  const report = await validateLanguageAudioManifest(manifest, { mediaRoot });
  console.log(`Audio manifest: ${report.assetCount} assets (${report.approvedCount} approved, ${report.draftCount} draft).`);
  for (const error of report.errors) console.error(`[${error.code}] ${error.index === null ? 'manifest' : `asset ${error.index + 1}`}: ${error.message}`);
  if (report.errors.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await runCli();
