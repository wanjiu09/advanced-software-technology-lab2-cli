import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import ts from 'typescript';

function* files(dir) {
  for (const entry of readdirSync(dir, {withFileTypes: true})) {
    const file = join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules') yield* files(file);
    else if (file.endsWith('.ts')) yield file;
  }
}

const publicType = /^src\/(api\/[^/]+|domain\/(?:Shape|Group|GeometricShape|Geometry)|application\/ShapeView)\.js$/;
const sources = [...files('src'), ...(existsSync('plugins') ? files('plugins') : [])];
for (const source of sources) {
  const scope = source.match(/^(plugins\/[^/]+|src\/builtins\/[^/]+)\//)?.[0];
  if (/^src\/(bootstrap|host)\//.test(source)) continue;
  const { importedFiles } = ts.preProcessFile(readFileSync(source, 'utf8'), true, true);
  for (const { fileName } of importedFiles) {
    if (!fileName.startsWith('.')) continue;
    const path = normalize(join(dirname(source), fileName)).replaceAll('\\', '/');
    const allowed = scope ? path.startsWith(scope) || publicType.test(path)
      : /^src\//.test(path) && !/^src\/(builtins|bootstrap|host)\//.test(path);
    assert.ok(allowed, source + ' -> ' + path);
  }
}
console.log('Dependency boundaries OK:', sources.length, 'runtime TypeScript files');
