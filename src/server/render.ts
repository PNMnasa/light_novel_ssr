import fs from 'node:fs';
import path from 'node:path';
import { renderPage, type AssetTags } from '../shared/views.ts';
import type { AppData, ViewUi } from '../shared/types.ts';

interface ManifestEntry {
  file: string;
  css?: string[];
  isEntry?: boolean;
}

let cachedManifest: Record<string, ManifestEntry> | null = null;

function loadManifest(): Record<string, ManifestEntry> {
  if (cachedManifest) return cachedManifest;
  const candidates = [
    path.join(process.cwd(), 'dist', 'client', '.vite', 'manifest.json'),
    path.join(process.cwd(), 'dist', '.vite', 'manifest.json'),
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) {
      cachedManifest = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<
        string,
        ManifestEntry
      >;
      return cachedManifest;
    }
  }
  cachedManifest = {};
  return cachedManifest;
}

function productionAssets(): AssetTags {
  const manifest = loadManifest();
  const entry =
    manifest['src/client/main.ts'] ??
    Object.values(manifest).find((item) => item.isEntry);
  if (!entry) {
    return {
      styles: '',
      scripts: '<script type="module" src="/assets/main.js"></script>',
    };
  }
  const styles = (entry.css ?? [])
    .map((href) => `<link rel="stylesheet" href="/${href}">`)
    .join('\n    ');
  return {
    styles,
    scripts: `<script type="module" src="/${entry.file}"></script>`,
  };
}

function developmentAssets(): AssetTags {
  return {
    styles: '',
    scripts: `<script type="module" src="/@vite/client"></script>
    <script type="module" src="/src/client/main.ts"></script>`,
  };
}

export function renderDocument(
  data: AppData,
  ui: ViewUi,
  dev: boolean,
): string {
  return renderPage(data, ui, dev ? developmentAssets() : productionAssets());
}
