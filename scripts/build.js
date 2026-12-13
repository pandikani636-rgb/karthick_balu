import { execSync } from 'child_process';

console.log(`[Build Engine] Platform: ${process.platform} (${process.arch})`);

// On Vercel / Linux cloud servers, ensure the Linux Rollup native binary is present
if (process.platform === 'linux') {
  console.log('[Build Engine] Linux environment detected. Installing @rollup/rollup-linux-x64-gnu...');
  try {
    execSync('npm install --no-save @rollup/rollup-linux-x64-gnu', {
      cwd: './frontend',
      stdio: 'inherit',
    });
  } catch (err) {
    console.warn('[Build Engine] Warning while installing rollup linux binary:', err.message);
  }
}



console.log('[Build Engine] Building Vite frontend...');
execSync('npm --prefix frontend run build', { stdio: 'inherit' });
console.log('[Build Engine] Frontend built successfully!');
