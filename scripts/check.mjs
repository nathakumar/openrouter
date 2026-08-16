import { access, readFile } from 'node:fs/promises';

const requiredFiles = ['index.html', 'src/main.js', 'src/styles.css', 'server/index.mjs', 'server/db.mjs', 'server/auth.mjs', 'sql/schema.sql', 'sql/queries.sql'];
for (const file of requiredFiles) await access(file);
const html = await readFile('index.html', 'utf8');
const js = await readFile('src/main.js', 'utf8');
const server = await readFile('server/index.mjs', 'utf8');
const schema = await readFile('sql/schema.sql', 'utf8');
if (!html.includes('id="root"')) throw new Error('index.html must include root element');
if (!html.includes('/src/main.js')) throw new Error('index.html must load src/main.js');
for (const endpoint of ['/api/auth/register', '/api/providers', '/api/models', '/api/keys', '/api/chat/completions']) {
  if (!server.includes(endpoint)) throw new Error(`server must expose ${endpoint}`);
}
for (const table of ['users', 'providers', 'models', 'api_keys', 'requests']) {
  if (!schema.includes(`CREATE TABLE ${table}`)) throw new Error(`schema must create ${table}`);
}
if (!js.includes('Call your AI gateway')) throw new Error('main.js must render functional dashboard');
console.log('Full-stack clone checks passed');
