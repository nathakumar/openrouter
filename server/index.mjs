import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { JsonDatabase } from './db.mjs';
import { config, loadEnv } from './config.mjs';
import { hashPassword, hashSecret, publicKey, uid, verifyPassword } from './auth.mjs';

await loadEnv();
const appConfig = config();
const db = new JsonDatabase(appConfig.dataFile);
await db.load();
for (const provider of db.table('providers')) {
  if (provider.id === 'openai' && appConfig.openaiApiKey) {
    provider.apiKey = appConfig.openaiApiKey;
    provider.enabled = true;
  }
  if (provider.id === 'anthropic' && appConfig.anthropicApiKey) {
    provider.apiKey = appConfig.anthropicApiKey;
    provider.enabled = true;
  }
}
await db.save();

const port = appConfig.port;
const root = new URL('..', import.meta.url).pathname;
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(body));
};

const parseBody = async (req) => {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
};

const bearer = (req) => (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
const currentUser = (req) => {
  const token = bearer(req);
  const session = db.table('sessions').find((item) => item.token === token && new Date(item.expiresAt) > new Date());
  return session && db.table('users').find((user) => user.id === session.userId);
};
const requireUser = (req, res) => {
  const user = currentUser(req);
  if (!user) send(res, 401, { error: 'Authentication required' });
  return user;
};

const safeProvider = ({ apiKey, ...provider }) => ({ ...provider, hasApiKey: Boolean(apiKey) });
const safeKey = ({ secretHash, ...key }) => key;
const enabledModels = () => db.table('models').filter((model) => model.enabled && db.table('providers').some((provider) => provider.id === model.providerId && provider.enabled));

async function routeChat(req, res) {
  const presented = bearer(req);
  const key = db.table('apiKeys').find((item) => item.secretHash === hashSecret(presented) && item.enabled);
  if (!key) return send(res, 401, { error: 'Valid site API key required' });
  const body = await parseBody(req);
  const model = enabledModels().find((item) => item.id === body.model) || enabledModels()[0];
  if (!model) return send(res, 400, { error: 'No enabled provider/model is available' });
  const provider = db.table('providers').find((item) => item.id === model.providerId);
  const prompt = (body.messages || []).map((message) => message.content).join('\n').slice(0, 500);
  let usage = { prompt_tokens: Math.max(1, Math.ceil(prompt.length / 4)), completion_tokens: 42, total_tokens: Math.max(1, Math.ceil(prompt.length / 4)) + 42 };
  let payload = {
    id: uid('chat'),
    object: 'chat.completion',
    model: model.id,
    provider: provider.name,
    choices: [{ index: 0, message: { role: 'assistant', content: `Demo response routed through ${provider.name}/${model.name}: ${prompt || 'Hello from your OpenRouter clone.'}` }, finish_reason: 'stop' }],
    usage,
  };
  let status = 'mocked';

  if (provider.apiKey) {
    try {
      const upstream = await fetch(`${provider.baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { authorization: `Bearer ${provider.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ ...body, model: model.id }),
        signal: AbortSignal.timeout(30_000),
      });
      payload = await upstream.json();
      usage = payload.usage || usage;
      payload.provider = provider.name;
      status = upstream.ok ? 'proxied' : 'upstream_error';
      if (!upstream.ok) payload.error = payload.error || { message: 'Upstream provider returned an error' };
    } catch (error) {
      status = 'fallback_mocked';
      payload.warning = `Provider proxy failed, returned local fallback: ${error.message}`;
    }
  }

  const request = { id: uid('req'), userId: key.userId, apiKeyId: key.id, providerId: provider.id, modelId: model.id, status, usage, createdAt: new Date().toISOString() };
  db.table('requests').unshift(request);
  await db.save();
  send(res, status === 'upstream_error' ? 502 : 200, payload);
}

async function api(req, res, path) {
  if (path === '/api/auth/register' && req.method === 'POST') {
    const body = await parseBody(req);
    if (!body.email || !body.password) return send(res, 400, { error: 'Email and password are required' });
    if (db.table('users').some((user) => user.email === body.email)) return send(res, 409, { error: 'Email already registered' });
    const user = { id: uid('usr'), email: body.email, passwordHash: hashPassword(body.password), createdAt: new Date().toISOString() };
    const token = uid('sess');
    db.table('users').push(user);
    db.table('sessions').push({ token, userId: user.id, expiresAt: new Date(Date.now() + appConfig.sessionTtlHours * 3600_000).toISOString() });
    await db.save();
    return send(res, 201, { token, user: { id: user.id, email: user.email } });
  }
  if (path === '/api/auth/login' && req.method === 'POST') {
    const body = await parseBody(req);
    const user = db.table('users').find((item) => item.email === body.email);
    if (!user || !verifyPassword(body.password || '', user.passwordHash)) return send(res, 401, { error: 'Invalid login' });
    const token = uid('sess');
    db.table('sessions').push({ token, userId: user.id, expiresAt: new Date(Date.now() + appConfig.sessionTtlHours * 3600_000).toISOString() });
    await db.save();
    return send(res, 200, { token, user: { id: user.id, email: user.email } });
  }
  if (path === '/api/chat/completions' && req.method === 'POST') return routeChat(req, res);

  const user = requireUser(req, res);
  if (!user) return;
  if (path === '/api/me') return send(res, 200, { user: { id: user.id, email: user.email } });
  if (path === '/api/providers' && req.method === 'GET') return send(res, 200, { providers: db.table('providers').map(safeProvider) });
  if (path === '/api/providers' && req.method === 'POST') {
    const body = await parseBody(req);
    const provider = { id: body.id || uid('prv'), name: body.name, baseUrl: body.baseUrl, apiKey: body.apiKey || '', enabled: Boolean(body.enabled), createdAt: new Date().toISOString() };
    db.table('providers').push(provider); await db.save(); return send(res, 201, { provider: safeProvider(provider) });
  }
  if (path.startsWith('/api/providers/') && req.method === 'PATCH') {
    const provider = db.table('providers').find((item) => item.id === path.split('/').pop());
    if (!provider) return send(res, 404, { error: 'Provider not found' });
    Object.assign(provider, await parseBody(req)); await db.save(); return send(res, 200, { provider: safeProvider(provider) });
  }
  if (path === '/api/models' && req.method === 'GET') return send(res, 200, { models: db.table('models') });
  if (path === '/api/models' && req.method === 'POST') {
    const body = await parseBody(req);
    const model = { id: body.id, providerId: body.providerId, name: body.name, contextWindow: Number(body.contextWindow || 0), inputPrice: Number(body.inputPrice || 0), outputPrice: Number(body.outputPrice || 0), enabled: body.enabled !== false };
    db.table('models').push(model); await db.save(); return send(res, 201, { model });
  }
  if (path === '/api/keys' && req.method === 'GET') return send(res, 200, { apiKeys: db.table('apiKeys').filter((key) => key.userId === user.id).map(safeKey) });
  if (path === '/api/keys' && req.method === 'POST') {
    const secret = `or_${uid('key')}`;
    const key = { id: uid('ak'), userId: user.id, name: (await parseBody(req)).name || 'Default key', publicKey: publicKey(secret), secretHash: hashSecret(secret), enabled: true, createdAt: new Date().toISOString() };
    db.table('apiKeys').push(key); await db.save(); return send(res, 201, { apiKey: safeKey(key), secret });
  }
  if (path === '/api/requests' && req.method === 'GET') return send(res, 200, { requests: db.table('requests').filter((item) => item.userId === user.id).slice(0, 25) });
  send(res, 404, { error: 'Not found' });
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith('/api/')) return api(req, res, url.pathname).catch((error) => send(res, 500, { error: error.message }));
  const requested = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = normalize(join(root, requested));
  if (!file.startsWith(root)) return send(res, 403, { error: 'Forbidden' });
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    const data = await readFile(join(root, 'index.html'));
    res.writeHead(200, { 'content-type': mime['.html'] });
    res.end(data);
  }
}

createServer(serveStatic).listen(port, () => console.log(`OpenRouter clone running at http://localhost:${port}`));
