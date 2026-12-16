export interface DirectoryEntry {
  readonly kind: 'directory' | 'file';
  readonly name: string;
}

/** Direct children only. Directory access and command formatting are independent. */
export interface DirectoryReader {
  cwd(): string;
  read(path: string): Promise<readonly DirectoryEntry[]>;
}
