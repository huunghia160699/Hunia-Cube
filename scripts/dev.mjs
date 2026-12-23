import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
process.chdir(root);
const hash = createHash('sha256').update(readFileSync('package-lock.json')).digest('hex');
const stamp = 'node_modules/.hunia-lock-hash';
const run = (cmd, args) => {
  const result = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.error) { console.error(result.error.message); process.exit(1); }
  if (result.status !== 0) process.exit(result.status ?? 1);
};
if (!existsSync('node_modules/.bin/tauri'+(process.platform==='win32'?'.cmd':'')) ||
    !existsSync(stamp) || readFileSync(stamp,'utf8') !== hash) {
  console.log('Đồng bộ dependencies từ package-lock.json...');
  run('npm',['ci','--no-audit','--no-fund']);
  writeFileSync(stamp,hash);
}
run('npm',['exec','--','tauri','dev']);
