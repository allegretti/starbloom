/**
 * gitForge.ts
 *
 * Universal Git Forge detection and link generation for GitHub, GitLab,
 * Bitbucket, Azure Repos, Codeberg, Gitea, Forgejo, and self-hosted / generic Git.
 */

export type GitForgeType =
  | 'github'
  | 'gitlab'
  | 'bitbucket'
  | 'azure'
  | 'codeberg'
  | 'gitea'
  | 'forgejo'
  | 'git';

export interface GitForge {
  type: GitForgeType;
  name: string;
  brandColor: string;
  supportsAvatar: boolean;
  getUserProfileUrl: (username: string, webUrl?: string | null) => string | null;
  getRepoUrl: (webUrl?: string | null) => string | null;
  getCommitUrl: (sha: string, webUrl?: string | null) => string | null;
  getBranchUrl: (branch: string, webUrl?: string | null) => string | null;
}

function getHostOrigin(webUrl?: string | null): string | null {
  if (!webUrl) return null;
  try {
    return new URL(webUrl).origin;
  } catch {
    return null;
  }
}

export const FORGES: Record<GitForgeType, GitForge> = {
  github: {
    type: 'github',
    name: 'GitHub',
    brandColor: '#24292f',
    supportsAvatar: true,
    getUserProfileUrl: (username) => (username ? `https://github.com/${username}` : null),
    getRepoUrl: (webUrl) => webUrl ?? null,
    getCommitUrl: (sha, webUrl) => (webUrl && sha ? `${webUrl}/commit/${sha}` : null),
    getBranchUrl: (branch, webUrl) => (webUrl && branch ? `${webUrl}/tree/${branch}` : null),
  },
  gitlab: {
    type: 'gitlab',
    name: 'GitLab',
    brandColor: '#fc6d26',
    supportsAvatar: false,
    getUserProfileUrl: (username, webUrl) => {
      if (!username) return null;
      const origin = getHostOrigin(webUrl) || 'https://gitlab.com';
      return `${origin}/${username}`;
    },
    getRepoUrl: (webUrl) => webUrl ?? null,
    getCommitUrl: (sha, webUrl) => (webUrl && sha ? `${webUrl}/-/commit/${sha}` : null),
    getBranchUrl: (branch, webUrl) => (webUrl && branch ? `${webUrl}/-/tree/${branch}` : null),
  },
  bitbucket: {
    type: 'bitbucket',
    name: 'Bitbucket',
    brandColor: '#0052cc',
    supportsAvatar: false,
    getUserProfileUrl: (username) => (username ? `https://bitbucket.org/${username}` : null),
    getRepoUrl: (webUrl) => webUrl ?? null,
    getCommitUrl: (sha, webUrl) => (webUrl && sha ? `${webUrl}/commits/${sha}` : null),
    getBranchUrl: (branch, webUrl) => (webUrl && branch ? `${webUrl}/src/${branch}` : null),
  },
  azure: {
    type: 'azure',
    name: 'Azure Repos',
    brandColor: '#0078d4',
    supportsAvatar: false,
    getUserProfileUrl: () => null,
    getRepoUrl: (webUrl) => webUrl ?? null,
    getCommitUrl: (sha, webUrl) => (webUrl && sha ? `${webUrl}/commit/${sha}` : null),
    getBranchUrl: (branch, webUrl) => (webUrl && branch ? `${webUrl}?version=GB${branch}` : null),
  },
  codeberg: {
    type: 'codeberg',
    name: 'Codeberg',
    brandColor: '#2185d0',
    supportsAvatar: false,
    getUserProfileUrl: (username) => (username ? `https://codeberg.org/${username}` : null),
    getRepoUrl: (webUrl) => webUrl ?? null,
    getCommitUrl: (sha, webUrl) => (webUrl && sha ? `${webUrl}/commit/${sha}` : null),
    getBranchUrl: (branch, webUrl) => (webUrl && branch ? `${webUrl}/src/branch/${branch}` : null),
  },
  gitea: {
    type: 'gitea',
    name: 'Gitea',
    brandColor: '#609926',
    supportsAvatar: false,
    getUserProfileUrl: (username, webUrl) => {
      if (!username) return null;
      const origin = getHostOrigin(webUrl);
      return origin ? `${origin}/${username}` : null;
    },
    getRepoUrl: (webUrl) => webUrl ?? null,
    getCommitUrl: (sha, webUrl) => (webUrl && sha ? `${webUrl}/commit/${sha}` : null),
    getBranchUrl: (branch, webUrl) => (webUrl && branch ? `${webUrl}/src/branch/${branch}` : null),
  },
  forgejo: {
    type: 'forgejo',
    name: 'Forgejo',
    brandColor: '#ff5c5c',
    supportsAvatar: false,
    getUserProfileUrl: (username, webUrl) => {
      if (!username) return null;
      const origin = getHostOrigin(webUrl);
      return origin ? `${origin}/${username}` : null;
    },
    getRepoUrl: (webUrl) => webUrl ?? null,
    getCommitUrl: (sha, webUrl) => (webUrl && sha ? `${webUrl}/commit/${sha}` : null),
    getBranchUrl: (branch, webUrl) => (webUrl && branch ? `${webUrl}/src/branch/${branch}` : null),
  },
  git: {
    type: 'git',
    name: 'Git',
    brandColor: '#F05032',
    supportsAvatar: false,
    getUserProfileUrl: () => null,
    getRepoUrl: (webUrl) => webUrl ?? null,
    getCommitUrl: (sha, webUrl) => (webUrl && sha ? `${webUrl}/commit/${sha}` : null),
    getBranchUrl: (branch, webUrl) => (webUrl && branch ? `${webUrl}/tree/${branch}` : null),
  },
};

/**
 * Detects the Git forge based on remote URL or label string.
 * Falls back to the universal Git forge for generic remotes, local repos, or internal networks.
 */
export function detectGitForge(webUrl?: string | null, label?: string | null): GitForge {
  const target = `${webUrl || ''} ${label || ''}`.toLowerCase();

  if (target.includes('github.com')) {
    return FORGES.github;
  }
  if (target.includes('gitlab.com') || target.includes('gitlab.')) {
    return FORGES.gitlab;
  }
  if (target.includes('bitbucket.org') || target.includes('bitbucket.')) {
    return FORGES.bitbucket;
  }
  if (target.includes('dev.azure.com') || target.includes('visualstudio.com')) {
    return FORGES.azure;
  }
  if (target.includes('codeberg.org')) {
    return FORGES.codeberg;
  }
  if (target.includes('forgejo')) {
    return FORGES.forgejo;
  }
  if (target.includes('gitea')) {
    return FORGES.gitea;
  }

  return FORGES.git;
}

/**
 * Attempts to extract the repository owner / organization username from a forge URL.
 */
export function extractForgeUsername(webUrl?: string | null, forgeType?: GitForgeType): string | null {
  if (!webUrl) return null;

  try {
    const parsed = new URL(webUrl);
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length === 0) return null;

    if (forgeType === 'azure') {
      // https://dev.azure.com/{org}/{project}/...
      return segments[0] || null;
    }

    // GitHub, GitLab, Bitbucket, Codeberg, Gitea: path is /:owner/:repo
    return segments[0] || null;
  } catch {
    return null;
  }
}

