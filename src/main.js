import './styles.css';

const state = { token: localStorage.getItem('or_token'), user: null, providers: [], models: [], keys: [], requests: [], lastSecret: '' };
const $ = (selector) => document.querySelector(selector);

async function api(path, options = {}) {
  const headers = { 'content-type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers.authorization = `Bearer ${state.token}`;
  const response = await fetch(path, { ...options, headers, body: options.body && JSON.stringify(options.body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function shell() {
  $('#root').innerHTML = `
    <header class="header"><a class="brand" href="#top"><span class="brand-mark">⌁</span><span>OpenRouter</span></a><nav class="nav"><a href="#providers">Providers</a><a href="#models">Models</a><a href="#keys">API Keys</a><a href="#playground">Playground</a></nav><div class="header-actions"><span id="userEmail"></span><button class="ghost" id="logout">Logout</button></div></header>
    <main>
      <section class="hero" id="top"><div class="hero-copy"><div class="eyebrow">✦ Full-stack AI gateway clone</div><h1>Manage providers, models, keys, and AI calls.</h1><p>Register, connect LLM provider credentials, publish site API keys, and call a normalized OpenAI-style chat endpoint from your own applications.</p><div class="hero-actions"><a class="primary" href="#playground">Test chat API →</a><a class="secondary" href="#keys">Create API key</a></div><div class="stats"><div><strong id="providerCount">0</strong><span>Providers</span></div><div><strong id="modelCount">0</strong><span>Models</span></div><div><strong id="requestCount">0</strong><span>Requests</span></div></div></div><div class="hero-card"><div class="card-toolbar"><span></span><span></span><span></span><code>POST /api/chat/completions</code></div><pre>curl http://localhost:5173/api/chat/completions \\
  -H "Authorization: Bearer or_key..." \\
  -H "Content-Type: application/json" \\
  -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"Hello"}]}'</pre><div class="response-card"><span class="pulse"></span><div><strong>OpenAI-compatible response</strong><p>Routes to enabled providers and logs token usage.</p></div></div></div></section>
      <section class="grid-two"><form class="panel" id="providerForm"><p class="kicker">Providers</p><h2>Connect LLM providers</h2><label>Name<input name="name" value="OpenAI" required></label><label>Provider ID<input name="id" value="openai-custom" required></label><label>Base URL<input name="baseUrl" value="https://api.openai.com/v1" required></label><label>API key<input name="apiKey" type="password" placeholder="sk-..."></label><label class="check"><input name="enabled" type="checkbox" checked> Enabled</label><button class="primary">Add provider</button><div id="providers" class="cards"></div></form><form class="panel" id="modelForm"><p class="kicker">Models</p><h2>Add LLM models</h2><label>Model ID<input name="id" value="gpt-4o-mini-custom" required></label><label>Name<input name="name" value="GPT-4o mini custom" required></label><label>Provider<select name="providerId" id="providerSelect"></select></label><div class="form-row"><label>Context<input name="contextWindow" type="number" value="128000"></label><label>Input $/1M<input name="inputPrice" type="number" step="0.01" value="0.15"></label><label>Output $/1M<input name="outputPrice" type="number" step="0.01" value="0.60"></label></div><button class="primary">Add model</button><div id="models" class="model-table"></div></form></section>
      <section class="grid-two"><div class="panel" id="keys"><p class="kicker">Site API keys</p><h2>Issue keys for your apps</h2><div class="hero-actions"><input id="keyName" placeholder="Production app"><button class="primary" id="createKey">Create key</button></div><pre id="newSecret" class="secret"></pre><div id="keyList" class="cards"></div></div><form class="panel" id="playground"><p class="kicker">Playground</p><h2>Call your AI gateway</h2><label>Site API key<input name="siteKey" placeholder="or_key_..."></label><label>Model<select name="model" id="modelSelect"></select></label><label>Message<textarea name="message">Explain why unified model routing is useful.</textarea></label><button class="primary">Send chat request</button><pre id="chatResult" class="secret"></pre></form></section>
      <section class="panel"><p class="kicker">Observability</p><h2>Recent requests</h2><div id="requests" class="model-table"></div></section>
    </main><footer><div class="footer-grid"><div><strong>OpenRouter Clone</strong><p>Functional self-hosted AI gateway prototype with auth, provider management, model registry, API keys, and chat routing.</p></div><div>SQL schema included</div><div>JSON persistence</div><div>OpenAI-style API</div><div>No install dependencies</div></div></footer>`;
  $('#logout').onclick = () => { localStorage.removeItem('or_token'); location.reload(); };
}

function authScreen() {
  $('#root').innerHTML = `<main class="auth"><form class="panel auth-card" id="authForm"><p class="kicker">OpenRouter Clone</p><h1>Sign in or create an account</h1><p>Use any email/password for this local prototype.</p><label>Email<input name="email" type="email" value="demo@example.com" required></label><label>Password<input name="password" type="password" value="password123" required></label><div class="hero-actions"><button class="primary" name="mode" value="login">Login</button><button class="secondary" name="mode" value="register">Register</button></div><pre id="authError" class="secret"></pre></form></main>`;
  $('#authForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    const mode = event.submitter.value;
    try {
      const data = await api(`/api/auth/${mode}`, { method: 'POST', body });
      state.token = data.token; localStorage.setItem('or_token', state.token); await boot();
    } catch (error) { $('#authError').textContent = error.message; }
  });
}

function render() {
  $('#userEmail').textContent = state.user.email;
  $('#providerCount').textContent = state.providers.filter((p) => p.enabled).length;
  $('#modelCount').textContent = state.models.filter((m) => m.enabled).length;
  $('#requestCount').textContent = state.requests.length;
  $('#providerSelect').innerHTML = state.providers.map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
  $('#modelSelect').innerHTML = state.models.map((m) => `<option value="${m.id}">${m.name}</option>`).join('');
  $('#providers').innerHTML = state.providers.map((p) => `<article class="mini-card"><strong>${p.name}</strong><span>${p.baseUrl}</span><small>${p.enabled ? 'Enabled' : 'Disabled'} · ${p.hasApiKey ? 'API key saved' : 'No API key'}</small></article>`).join('');
  $('#models').innerHTML = `<div class="table-row table-head"><span>Model</span><span>Provider</span><span>Context</span><span>Input</span><span>Output</span></div>${state.models.map((m) => `<div class="table-row"><span><strong>${m.name}</strong><small>${m.id}</small></span><span>${m.providerId}</span><span>${m.contextWindow}</span><span>$${m.inputPrice}</span><span>$${m.outputPrice}</span></div>`).join('')}`;
  $('#keyList').innerHTML = state.keys.map((k) => `<article class="mini-card"><strong>${k.name}</strong><span>${k.publicKey}</span><small>${k.enabled ? 'Enabled' : 'Disabled'} · ${new Date(k.createdAt).toLocaleString()}</small></article>`).join('');
  $('#requests').innerHTML = `<div class="table-row table-head"><span>Request</span><span>Provider</span><span>Model</span><span>Status</span><span>Tokens</span></div>${state.requests.map((r) => `<div class="table-row"><span><strong>${r.id}</strong><small>${new Date(r.createdAt).toLocaleString()}</small></span><span>${r.providerId}</span><span>${r.modelId}</span><span>${r.status}</span><span>${r.usage.total_tokens}</span></div>`).join('')}`;
}

async function refresh() {
  const [me, providers, models, keys, requests] = await Promise.all([api('/api/me'), api('/api/providers'), api('/api/models'), api('/api/keys'), api('/api/requests')]);
  Object.assign(state, { user: me.user, providers: providers.providers, models: models.models, keys: keys.apiKeys, requests: requests.requests });
  render();
}

function bindForms() {
  $('#providerForm').addEventListener('submit', async (event) => { event.preventDefault(); await api('/api/providers', { method: 'POST', body: Object.fromEntries(new FormData(event.currentTarget)) }); event.currentTarget.reset(); await refresh(); });
  $('#modelForm').addEventListener('submit', async (event) => { event.preventDefault(); await api('/api/models', { method: 'POST', body: Object.fromEntries(new FormData(event.currentTarget)) }); event.currentTarget.reset(); await refresh(); });
  $('#createKey').onclick = async () => { const data = await api('/api/keys', { method: 'POST', body: { name: $('#keyName').value } }); $('#newSecret').textContent = `Copy now, shown once:\n${data.secret}`; await refresh(); };
  $('#playground').addEventListener('submit', async (event) => { event.preventDefault(); const form = Object.fromEntries(new FormData(event.currentTarget)); const data = await api('/api/chat/completions', { method: 'POST', headers: { authorization: `Bearer ${form.siteKey}` }, body: { model: form.model, messages: [{ role: 'user', content: form.message }] } }); $('#chatResult').textContent = JSON.stringify(data, null, 2); await refresh(); });
}

async function boot() {
  if (!state.token) return authScreen();
  try { shell(); bindForms(); await refresh(); } catch { localStorage.removeItem('or_token'); state.token = null; authScreen(); }
}

boot();
