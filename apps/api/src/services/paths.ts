import path from "node:path";

export function getRepoRoot(): string {
  return path.resolve(process.cwd(), "../..");
}

export function getDataDir(): string {
  return path.join(getRepoRoot(), "data");
}

export function getConfigPath(): string {
  return path.join(getDataDir(), "config.json");
}

export function getDbPath(): string {
  return path.join(getDataDir(), "index.db");
}

export function toPosixPath(p: string): string {
  return p.split(path.sep).join(path.posix.sep);
}

