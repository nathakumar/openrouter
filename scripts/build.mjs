import { cp, mkdir, rm } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await mkdir('dist/src', { recursive: true });
await mkdir('dist/server', { recursive: true });
await mkdir('dist/sql', { recursive: true });
await cp('index.html', 'dist/index.html');
await cp('package.json', 'dist/package.json');
await cp('src', 'dist/src', { recursive: true });
await cp('server', 'dist/server', { recursive: true });
await cp('sql', 'dist/sql', { recursive: true });
console.log('Built full-stack static assets and server into dist/');
