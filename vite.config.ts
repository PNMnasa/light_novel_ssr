import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

function resolveBasePath(): string {
  const explicit = process.env['VITE_BASE_PATH'];
  if (explicit) return explicit.endsWith('/') ? explicit : `${explicit}/`;
  const githubRepo = process.env['GITHUB_REPOSITORY'];
  if (githubRepo) {
    const repoName = githubRepo.split('/')[1];
    if (repoName) return `/${repoName}/`;
  }
  return '/';
}

function githubPages404Plugin(): Plugin {
  let outDir = 'dist';
  return {
    name: 'github-pages-404',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const indexFile = path.resolve(outDir, 'index.html');
      const notFoundFile = path.resolve(outDir, '404.html');
      if (fs.existsSync(indexFile)) {
        fs.copyFileSync(indexFile, notFoundFile);
      }
    },
  };
}

export default defineConfig({
  base: resolveBasePath(),
  plugins: [githubPages404Plugin()],
});
