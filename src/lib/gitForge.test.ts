import { describe, expect, it } from 'vitest';
import { detectGitForge, extractForgeUsername, FORGES } from './gitForge';

describe('detectGitForge', () => {
  it('detects GitHub from webUrl and label', () => {
    const fromUrl = detectGitForge('https://github.com/allegretti/node-grove', 'github.com/allegretti/node-grove');
    expect(fromUrl.type).toBe('github');
    expect(fromUrl.name).toBe('GitHub');
    expect(fromUrl.supportsAvatar).toBe(true);
  });

  it('detects GitLab from webUrl and label', () => {
    const fromUrl = detectGitForge('https://gitlab.com/org/project', 'gitlab.com/org/project');
    expect(fromUrl.type).toBe('gitlab');
    expect(fromUrl.name).toBe('GitLab');
    expect(fromUrl.supportsAvatar).toBe(false);

    const selfHosted = detectGitForge('https://gitlab.mycompany.internal/org/project');
    expect(selfHosted.type).toBe('gitlab');
  });

  it('detects Bitbucket', () => {
    const forge = detectGitForge('https://bitbucket.org/team/repo');
    expect(forge.type).toBe('bitbucket');
    expect(forge.name).toBe('Bitbucket');
  });

  it('detects Azure Repos', () => {
    const devAzure = detectGitForge('https://dev.azure.com/myorg/myproj/_git/myrepo');
    expect(devAzure.type).toBe('azure');
    expect(devAzure.name).toBe('Azure Repos');

    const vsts = detectGitForge('https://myorg.visualstudio.com/DefaultCollection/_git/myrepo');
    expect(vsts.type).toBe('azure');
  });

  it('detects Codeberg', () => {
    const forge = detectGitForge('https://codeberg.org/user/repo');
    expect(forge.type).toBe('codeberg');
    expect(forge.name).toBe('Codeberg');
  });

  it('detects Gitea and Forgejo', () => {
    const gitea = detectGitForge('https://gitea.example.com/user/repo');
    expect(gitea.type).toBe('gitea');

    const forgejo = detectGitForge('https://forgejo.example.com/user/repo');
    expect(forgejo.type).toBe('forgejo');
  });

  it('falls back to universal Git for generic or unknown remotes', () => {
    const internal = detectGitForge('https://git.corp.network/team/project');
    expect(internal.type).toBe('git');
    expect(internal.name).toBe('Git');
    expect(internal.supportsAvatar).toBe(false);

    const empty = detectGitForge(null, null);
    expect(empty.type).toBe('git');
  });
});

describe('Forge URL formatters', () => {
  it('generates correct URLs for GitHub', () => {
    const forge = FORGES.github;
    const web = 'https://github.com/allegretti/node-grove';
    expect(forge.getUserProfileUrl('allegretti')).toBe('https://github.com/allegretti');
    expect(forge.getCommitUrl('1234567', web)).toBe('https://github.com/allegretti/node-grove/commit/1234567');
    expect(forge.getBranchUrl('feature/abc', web)).toBe('https://github.com/allegretti/node-grove/tree/feature/abc');
  });

  it('generates correct URLs for GitLab', () => {
    const forge = FORGES.gitlab;
    const web = 'https://gitlab.com/org/project';
    expect(forge.getUserProfileUrl('janedoe', web)).toBe('https://gitlab.com/janedoe');
    expect(forge.getCommitUrl('abcdef0', web)).toBe('https://gitlab.com/org/project/-/commit/abcdef0');
    expect(forge.getBranchUrl('main', web)).toBe('https://gitlab.com/org/project/-/tree/main');
  });

  it('generates correct URLs for Bitbucket', () => {
    const forge = FORGES.bitbucket;
    const web = 'https://bitbucket.org/team/repo';
    expect(forge.getUserProfileUrl('devguy')).toBe('https://bitbucket.org/devguy');
    expect(forge.getCommitUrl('abcdef0', web)).toBe('https://bitbucket.org/team/repo/commits/abcdef0');
    expect(forge.getBranchUrl('main', web)).toBe('https://bitbucket.org/team/repo/src/main');
  });

  it('generates correct URLs for Azure Repos', () => {
    const forge = FORGES.azure;
    const web = 'https://dev.azure.com/myorg/myproj/_git/myrepo';
    expect(forge.getUserProfileUrl('anyone')).toBeNull();
    expect(forge.getCommitUrl('abcdef0', web)).toBe('https://dev.azure.com/myorg/myproj/_git/myrepo/commit/abcdef0');
    expect(forge.getBranchUrl('main', web)).toBe('https://dev.azure.com/myorg/myproj/_git/myrepo?version=GBmain');
  });

  it('generates correct URLs for Codeberg', () => {
    const forge = FORGES.codeberg;
    const web = 'https://codeberg.org/user/repo';
    expect(forge.getUserProfileUrl('codeberguser')).toBe('https://codeberg.org/codeberguser');
    expect(forge.getCommitUrl('abcdef0', web)).toBe('https://codeberg.org/user/repo/commit/abcdef0');
    expect(forge.getBranchUrl('main', web)).toBe('https://codeberg.org/user/repo/src/branch/main');
  });

  it('generates correct URLs for generic Git', () => {
    const forge = FORGES.git;
    const web = 'https://git.corp.net/team/repo';
    expect(forge.getUserProfileUrl('localuser')).toBeNull();
    expect(forge.getCommitUrl('abcdef0', web)).toBe('https://git.corp.net/team/repo/commit/abcdef0');
    expect(forge.getBranchUrl('main', web)).toBe('https://git.corp.net/team/repo/tree/main');
  });
});

describe('extractForgeUsername', () => {
  it('extracts owner from GitHub and GitLab URLs', () => {
    expect(extractForgeUsername('https://github.com/allegretti/node-grove', 'github')).toBe('allegretti');
    expect(extractForgeUsername('https://gitlab.com/company/project', 'gitlab')).toBe('company');
  });

  it('extracts organization from Azure Repos URLs', () => {
    expect(extractForgeUsername('https://dev.azure.com/enterprise/proj/_git/repo', 'azure')).toBe('enterprise');
  });

  it('returns null for null, empty or invalid URLs', () => {
    expect(extractForgeUsername(null)).toBeNull();
    expect(extractForgeUsername('')).toBeNull();
    expect(extractForgeUsername('not-a-url')).toBeNull();
  });
});

