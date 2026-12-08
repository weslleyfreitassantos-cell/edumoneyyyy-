import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SUPPORTED_LOCALES = new Set(['en-US', 'es-ES', 'ko-KR', 'fr-FR', 'de-DE', 'it-IT', 'ja-JP', 'zh-CN']);
const EXTENSIONS = new Set(['.mp3', '.m4a', '.ogg', '.wav', '.webm']);
const MAX_BATCH_SIZE = 50;
const MANIFEST_NAME = 'audio-candidates.v1.json';

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function isHttpsUrl(value) {
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
}

function normalizedText(value, locale) {
  let text = String(value ?? '').normalize('NFC').trim().replace(/\s+/gu, ' ');
  try { text = text.toLocaleLowerCase(locale); } catch { text = text.toLowerCase(); }
  return text;
}

function requestKey(request) {
  return `${request.locale.toLowerCase()}|${String(request.voice ?? '').trim().toLowerCase()}|${normalizedText(request.text, request.locale)}`;
}

function validateRequest(request) {
  if (!request || typeof request !== 'object') throw new Error('Each audio request must be an object.');
  if (!SUPPORTED_LOCALES.has(request.locale)) throw new Error(`Unsupported locale: ${request.locale ?? '(empty)'}.`);
  if (typeof request.text !== 'string' || !request.text.trim()) throw new Error('Audio request text is required.');
}

function validateGeneration(result) {
  if (!result || typeof result !== 'object') throw new Error('Provider returned no audio result.');
  if (!(Buffer.isBuffer(result.bytes) || result.bytes instanceof Uint8Array) || result.bytes.length === 0) throw new Error('Provider must return non-empty audio bytes.');
  if (typeof result.format !== 'string' || !EXTENSIONS.has(`.${result.format.replace(/^\./u, '').toLowerCase()}`)) throw new Error('Provider returned an unsupported audio format.');
  if (typeof result.voice !== 'string' || !result.voice.trim()) throw new Error('Provider voice identifier is required.');
  if (!isHttpsUrl(result.source)) throw new Error('Provider source URL must use HTTPS.');
  if (!result.license || typeof result.license.name !== 'string' || !result.license.name.trim() || !isHttpsUrl(result.license.url)) {
    throw new Error('Each voice result requires a named license with an HTTPS URL.');
  }
}

export async function generateAudioCandidateBatch({ requests, provider, outputDir }) {
  if (!Array.isArray(requests)) throw new Error('requests must be an array.');
  if (requests.length > MAX_BATCH_SIZE) throw new Error(`A batch may contain at most ${MAX_BATCH_SIZE} requests.`);
  if (!provider || typeof provider.generate !== 'function' || typeof provider.id !== 'string' || !provider.id.trim() || typeof provider.version !== 'string' || !provider.version.trim()) {
    throw new Error('Provider adapter must expose id, version, and generate(request).');
  }

  const uniqueRequests = new Map();
  for (const request of requests) {
    validateRequest(request);
    const key = requestKey(request);
    if (!uniqueRequests.has(key)) {
      uniqueRequests.set(key, { ...request, text: request.text.trim().normalize('NFC').replace(/\\s+/gu, ' ') });
    }
  }

  const target = path.resolve(outputDir);
  await mkdir(target, { recursive: true });
  const manifestPath = path.join(target, MANIFEST_NAME);
  try {
    await readFile(manifestPath);
    throw new Error(`Refusing to overwrite existing candidate manifest: ${manifestPath}`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  const assets = [];
  for (const request of uniqueRequests.values()) {
    const generated = await provider.generate(request);
    validateGeneration(generated);
    const extension = `.${generated.format.replace(/^\./u, '').toLowerCase()}`;
    const key = `${request.locale}|${generated.voice}|${request.text}|${provider.id}|${provider.version}`;
    const fileName = `${sha256(key)}${extension}`;
    const bytes = Buffer.from(generated.bytes);
    const checksum = sha256(bytes);
    const audioPath = path.join(target, fileName);
    try {
      await writeFile(audioPath, bytes, { flag: 'wx' });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const existing = await readFile(audioPath);
      if (sha256(existing) !== checksum) throw new Error(`Existing generated audio differs from candidate: ${fileName}`);
    }
    assets.push({
      locale: request.locale,
      text: request.text,
      voice: generated.voice,
      path: fileName,
      sha256: checksum,
      source: generated.source,
      license: generated.license,
      provider: { id: provider.id, version: provider.version },
      status: 'DRAFT',
    });
  }

  const manifest = { schemaVersion: 1, assets };
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { flag: 'wx' });
  return { manifest, manifestPath, generatedCount: assets.length, draftCount: assets.length };
}

async function runCli() {
  const [requestsPath, adapterPath, outputDir] = process.argv.slice(2);
  if (!requestsPath || !adapterPath || !outputDir) {
    console.error('Usage: node tools/languages/generate-audio-candidates.mjs <requests.json> <provider-adapter.mjs> <output-dir>');
    process.exitCode = 2;
    return;
  }
  const requestsFile = path.resolve(requestsPath);
  const adapterFile = path.resolve(adapterPath);
  const requestsPayload = JSON.parse(await readFile(requestsFile, 'utf8'));
  const adapter = await import(pathToFileURL(adapterFile).href);
  const result = await generateAudioCandidateBatch({
    requests: Array.isArray(requestsPayload) ? requestsPayload : requestsPayload.requests,
    provider: adapter.default ?? adapter.provider,
    outputDir: path.resolve(outputDir),
  });
  console.log(`Generated ${result.generatedCount} local audio candidates; all remain DRAFT in ${result.manifestPath}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await runCli();
}
