import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const rootDir = resolve(import.meta.dirname, '..');
const distDir = join(rootDir, 'dist');

function findSourceMaps(dir) {
  const maps = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      maps.push(...findSourceMaps(fullPath));
    } else if (entry.name.endsWith('.map')) {
      maps.push(fullPath);
    }
  }
  return maps;
}

if (!existsSync(join(distDir, 'manifest.json'))) {
  throw new Error('dist/manifest.json 不存在，请先执行 npm run build');
}

const sourceMaps = findSourceMaps(distDir);
if (sourceMaps.length > 0) {
  throw new Error(`检测到未关闭的 sourcemap 文件：\n${sourceMaps.join('\n')}`);
}

const pkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));
const rawVersion = String(pkg.version || '1.0.0').trim();
const displayVersion = rawVersion.endsWith('.0') ? rawVersion.slice(0, -2) : rawVersion;
const zipName = `Glossa-v${displayVersion}.zip`;
const zipPath = join(rootDir, zipName);

if (existsSync(zipPath)) {
  rmSync(zipPath);
}

if (process.platform === 'win32') {
  execFileSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-Command',
      `Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory('${distDir}', '${zipPath}')`,
    ],
    { stdio: 'inherit' },
  );
} else {
  execFileSync('zip', ['-r', zipPath, '.'], { cwd: distDir, stdio: 'inherit' });
}

console.log(`打包完成：${zipPath}`);
