import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

export async function loadEnv(file = resolve('.env')) {
  if (!existsSync(file)) return;
  const raw = await readFile(file, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const [key, ...valueParts] = trimmed.split('=');
    const value = valueParts.join('=').trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key.trim()]) process.env[key.trim()] = value;
  }
}

export function config() {
  return {
    port: Number(process.env.PORT || 5173),
    dataFile: process.env.DATA_FILE || new URL('../data/openrouter-clone.json', import.meta.url).pathname,
    sessionTtlHours: Number(process.env.SESSION_TTL_HOURS || 24),
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
  };
}
