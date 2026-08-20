import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname } from 'node:path';

const initialState = () => ({
  users: [],
  sessions: [],
  providers: [
    { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', apiKey: '', enabled: false, createdAt: new Date().toISOString() },
    { id: 'anthropic', name: 'Anthropic', baseUrl: 'https://api.anthropic.com/v1', apiKey: '', enabled: false, createdAt: new Date().toISOString() },
  ],
  models: [
    { id: 'gpt-4o-mini', providerId: 'openai', name: 'GPT-4o mini', contextWindow: 128000, inputPrice: 0.15, outputPrice: 0.6, enabled: true },
    { id: 'claude-3-5-sonnet', providerId: 'anthropic', name: 'Claude 3.5 Sonnet', contextWindow: 200000, inputPrice: 3, outputPrice: 15, enabled: true },
  ],
  apiKeys: [],
  requests: [],
});

export class JsonDatabase {
  constructor(file) {
    this.file = file;
    this.state = initialState();
  }

  async load() {
    await mkdir(dirname(this.file), { recursive: true });
    if (existsSync(this.file)) {
      this.state = { ...initialState(), ...JSON.parse(await readFile(this.file, 'utf8')) };
    } else {
      await this.save();
    }
  }

  async save() {
    const tmp = `${this.file}.tmp`;
    await writeFile(tmp, JSON.stringify(this.state, null, 2));
    await rename(tmp, this.file);
  }

  table(name) {
    return this.state[name];
  }
}
