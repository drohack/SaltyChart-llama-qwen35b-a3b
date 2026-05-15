import { execSync } from 'child_process';
import { resolve } from 'path';

const root = resolve(import.meta.dirname, '..');
execSync('npx vite build', {
  cwd: resolve(root, 'vite-app'),
  stdio: 'inherit',
});
