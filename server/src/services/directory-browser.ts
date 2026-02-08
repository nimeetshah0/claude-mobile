import { readdirSync, statSync, mkdirSync } from 'fs';
import path from 'path';
import { homedir } from 'os';

export interface DirectoryEntry {
  name: string;
  path: string;
  isDirectory: boolean;
}

export class DirectoryBrowser {
  /** List directory contents, returning only directories and filtering hidden/system dirs */
  list(dirPath?: string): { current: string; entries: DirectoryEntry[]; parent: string | null } {
    const resolved = dirPath ? path.resolve(dirPath) : homedir();

    // Safety: don't allow traversal above root
    const normalized = path.normalize(resolved);

    const entries: DirectoryEntry[] = [];

    try {
      const items = readdirSync(normalized, { withFileTypes: true });

      for (const item of items) {
        // Skip hidden files/dirs (starting with .)
        if (item.name.startsWith('.')) continue;

        // Skip node_modules and other uninteresting dirs
        if (['node_modules', '__pycache__', '.git'].includes(item.name)) continue;

        if (item.isDirectory()) {
          entries.push({
            name: item.name,
            path: path.join(normalized, item.name),
            isDirectory: true,
          });
        }
      }
    } catch {
      // Permission denied or doesn't exist — return empty
    }

    // Sort alphabetically
    entries.sort((a, b) => a.name.localeCompare(b.name));

    const parent = normalized === '/' ? null : path.dirname(normalized);

    return { current: normalized, entries, parent };
  }

  /** Create a new directory inside a parent path */
  create(parentPath: string, name: string): string {
    const resolved = path.resolve(parentPath, name);
    // Ensure the new dir is actually inside the parent (no traversal)
    if (!resolved.startsWith(path.resolve(parentPath) + '/')) {
      throw new Error('Invalid directory name');
    }
    mkdirSync(resolved, { recursive: true });
    return resolved;
  }

  /** Check if a directory exists and is accessible */
  isValidDirectory(dirPath: string): boolean {
    try {
      const stat = statSync(dirPath);
      return stat.isDirectory();
    } catch {
      return false;
    }
  }
}
