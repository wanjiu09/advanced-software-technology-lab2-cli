import { copyFileSync, existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
if (existsSync('plugins')) {
  for (const name of readdirSync('plugins')) {
    const path = join('plugins', name, 'package.json');
    if (!existsSync(path)) continue;
    mkdirSync(join(out, 'plugins', name), { recursive: true });
    copyFileSync(path, join(out, path));
  }
}
// Preserve the original CLI entry path after expanding the TypeScript root.
mkdirSync(join(out, 'bootstrap'), { recursive: true });
writeFileSync(join(out, 'bootstrap/main.js'), "import '../src/bootstrap/main.js';\n");
