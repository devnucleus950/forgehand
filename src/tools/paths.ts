import path from "node:path";

// Keeps the agent inside the workspace. This is a lexical check only: it does
// not follow symlinks (a real sandbox is Phase 2).
export function resolveInside(cwd: string, userPath: string): string {
  const root = path.resolve(cwd);
  const full = path.resolve(root, userPath);
  const rel = path.relative(root, full);
  if (rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel)) {
    throw new Error(`path "${userPath}" is outside the workspace`);
  }
  return full;
}
