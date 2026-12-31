const { spawn } = require('child_process');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';

function startProcess(label, command, args) {
  const child = spawn(command, args, {
    cwd: rootDir,
    stdio: 'inherit',
    shell: isWin
  });

  child.on('exit', (code, signal) => {
    if (signal !== 'SIGINT' && signal !== 'SIGTERM') {
      console.log(`[${label}] exited with code ${code ?? 'null'}`);
    }
  });

  return child;
}

console.log('Starting TwoWords unified backend (port 3001 / 3443) and Vite frontend (port 8000)...');
const backend = startProcess('backend', 'node', ['server/server.js']);
const frontend = startProcess('frontend', 'npm', ['run', 'dev']);

function shutdown() {
  backend.kill();
  frontend.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
