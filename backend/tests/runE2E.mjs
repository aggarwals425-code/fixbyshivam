import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';

const rootDir = path.resolve(import.meta.dirname, '..', '..');
const backendDir = path.join(rootDir, 'backend');
const dbPath = path.join(rootDir, 'data', 'db');
fs.mkdirSync(dbPath, { recursive: true });

function waitForPort(port, host = '127.0.0.1', timeoutMs = 15000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const sock = new net.Socket();
      sock.setTimeout(1000);
      sock.once('connect', () => {
        sock.destroy();
        resolve();
      });
      sock.once('error', () => {
        sock.destroy();
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Timeout waiting for port ${port}`));
        } else {
          setTimeout(check, 300);
        }
      });
      sock.connect(port, host);
    };
    check();
  });
}

let mongodProc;
let serverProc;

try {
  console.log('Starting local mongod...');
  mongodProc = spawn('mongod', ['--dbpath', dbPath, '--bind_ip', '127.0.0.1', '--port', '27017'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let mongodLogs = '';
  mongodProc.stdout.on('data', (d) => { mongodLogs += d.toString(); });
  mongodProc.stderr.on('data', (d) => { mongodLogs += d.toString(); });
  mongodProc.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error('mongod exited early with code', code, mongodLogs);
    }
  });
  try {
    await waitForPort(27017);
  } catch (err) {
    console.error('mongod logs:', mongodLogs);
    throw err;
  }
  console.log('MongoDB ready on 27017');

  const localTestEnv = {
    ...process.env,
    NODE_ENV: 'development',
    SMART_BILLING_MONGO_URI_DEV: 'mongodb://127.0.0.1:27017/shivam_billing_dev',
  };

  console.log('Seeding development database...');
  execSync('node src/seed/seedData.js', { cwd: backendDir, env: localTestEnv, stdio: 'inherit' });

  console.log('Starting Express API server...');
  serverProc = spawn('node', ['src/server.js'], {
    cwd: backendDir,
    env: localTestEnv,
    stdio: 'inherit',
    windowsHide: true,
  });
  await waitForPort(5000);

  console.log('Running E2E API & business-logic verification...');
  execSync('node tests/e2eVerify.js', { cwd: backendDir, env: localTestEnv, stdio: 'inherit' });

  console.log('Re-seeding clean development dataset after test mutations...');
  execSync('node src/seed/seedData.js', { cwd: backendDir, env: localTestEnv, stdio: 'inherit' });
} finally {
  if (serverProc && !serverProc.killed) serverProc.kill();
  if (mongodProc && !mongodProc.killed) mongodProc.kill();
}
