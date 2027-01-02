import { defineConfig, type Plugin, type ResolvedConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function collectDistFiles(rootDir: string, currentDir = rootDir): string[] {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectDistFiles(rootDir, fullPath));
      continue;
    }

    const relPath = path.relative(rootDir, fullPath).split(path.sep).join('/');
    if (relPath === 'sw.js' || relPath.endsWith('.map')) {
      continue;
    }
    files.push(relPath);
  }

  return files.sort();
}

function offlinePrecachePlugin(): Plugin {
  let outDir = 'dist';

  return {
    name: 'soundcrate-offline-precache',
    apply: 'build',
    configResolved(config: ResolvedConfig) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const swPath = path.join(outDir, 'sw.js');
      if (!fs.existsSync(swPath)) {
        return;
      }

      const files = collectDistFiles(outDir);
      const hash = crypto.createHash('sha256');
      for (const relPath of files) {
        hash.update(relPath);
        hash.update(fs.readFileSync(path.join(outDir, relPath)));
      }
      const buildHash = hash.digest('hex').slice(0, 12);

      const precacheUrls = Array.from(
        new Set(['./', './index.html', ...files.map((file) => `./${file}`)])
      );

      let swContent = fs.readFileSync(swPath, 'utf8');
      swContent = swContent
        .replace(
          /const CACHE_NAME = '[^']*';/,
          `const CACHE_NAME = 'soundcrate-shell-${buildHash}';`
        )
        .replace(
          /const APP_SHELL = \[[\s\S]*?\];/,
          `const APP_SHELL = ${JSON.stringify(precacheUrls, null, 2)};`
        );

      fs.writeFileSync(swPath, swContent, 'utf8');
    },
  };
}

export default defineConfig({
  base: '/OfflineMusicPlayer/',
  plugins: [react(), tailwindcss(), offlinePrecachePlugin()],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  optimizeDeps: {
    exclude: [],
  },
});
