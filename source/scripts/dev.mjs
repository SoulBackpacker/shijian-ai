import { spawn } from 'node:child_process';

const api = spawn(process.execPath, ['server/index.mjs'], {
  stdio: 'inherit',
  env: { ...process.env, PORT: process.env.PORT || '4178' },
});

const vite = spawn('npx', ['vite', '--port', '5178'], {
  stdio: 'inherit',
  env: process.env,
});

function shutdown() {
  api.kill('SIGTERM');
  vite.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
