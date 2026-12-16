import { readdir } from 'node:fs/promises';
import type { DirectoryEntry, DirectoryReader } from './DirectoryReader.js';

export class NodeDirectoryReader implements DirectoryReader {
  public cwd(): string {
    return process.cwd();
  }

  public async read(path: string): Promise<readonly DirectoryEntry[]> {
    const entries = await readdir(path, { withFileTypes: true });
    const result: DirectoryEntry[] = [];
    for (const entry of entries) {
      // Dirent describes the link itself. Omit links and special files without following them.
      if (entry.isDirectory()) result.push({ kind: 'directory', name: entry.name });
      else if (entry.isFile()) result.push({ kind: 'file', name: entry.name });
    }
    return result;
  }
}
