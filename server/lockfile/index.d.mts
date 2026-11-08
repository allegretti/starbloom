export interface LockfilePackage {
  name: string;
  version: string;
  dependencies: string[];
}

export interface LockGraph {
  ok: boolean;
  error?: string;
  pm: string;
  lockfile: string | null;
  packages: Map<string, LockfilePackage>;
  directDependencies: Set<string>;
  topLevelParents: Map<string, Set<string>>;
}

export function computeTopLevelParents(
  packages: Map<string, LockfilePackage>,
  directDeps: Set<string>,
): Map<string, Set<string>>;

export function loadProjectLockGraph(projectPath?: string): LockGraph;
