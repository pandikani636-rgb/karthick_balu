import { spawn } from 'child_process';

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const processes = [];
let shuttingDown = false;

function startService(name, args) {
  const child = spawn(npmCmd, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    console.log(`[${name}] exited (code=${code ?? 'null'}, signal=${signal ?? 'none'})`);
    shutdown(code ?? 0);
  });

  processes.push(child);
  return child;
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of processes) {
    if (!child.killed) {
      child.kill();
    }
  }
  process.exit(exitCode);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

console.log('========================================================');
console.log('Starting BizZolution Local Full Stack...');
console.log('Backend API : http://localhost:5000/api/v1');
console.log('Frontend UI : http://localhost:5173');
console.log('========================================================');

startService('backend', ['--prefix', 'backend', 'run', 'dev']);
startService('frontend', ['--prefix', 'frontend', 'run', 'dev']);
