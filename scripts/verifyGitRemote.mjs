#!/usr/bin/env node
// Manual check for the git-online plumbing: `yarn verify:git`.
//
// There is no test runner in this repo, so this is an assert-based script. It
// uses a throwaway bare repo under the OS temp dir and never touches the repo
// you run it from.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import {
  fetchRemote,
  fetchRemoteOnce,
  isSafePath,
  isSafeRef,
  listBranches,
  readStatus,
  readTimeline,
  toRemoteInfo,
} from '../server/git.mjs';

const git = (dir, ...args) =>
  execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const identity = ['-c', 'user.name=verify', '-c', 'user.email=verify@example.com'];
const commit = (dir, message) => git(dir, ...identity, 'commit', '-q', '--allow-empty', '-m', message);

let passed = 0;
const check = async (label, fn) => {
  await fn();
  passed++;
  console.log(`ok ${passed} - ${label}`);
};

console.log('# remote URL parsing');

await check('scp-like URL', () => {
  assert.deepEqual(toRemoteInfo('origin', 'git@github.com:allegretti/starbloom.git'), {
    name: 'origin',
    label: 'github.com/allegretti/starbloom',
    webUrl: 'https://github.com/allegretti/starbloom',
  });
});

await check('https URL drops the credentials', () => {
  const info = toRemoteInfo('origin', 'https://user:ghp_secret@github.com/acme/app.git');
  assert.deepEqual(info, {
    name: 'origin',
    label: 'github.com/acme/app',
    webUrl: 'https://github.com/acme/app',
  });
  assert.equal(JSON.stringify(info).includes('ghp_secret'), false);
});

await check('ssh URL drops the ssh port but keeps a self-hosted path', () => {
  assert.deepEqual(toRemoteInfo('origin', 'ssh://git@gitlab.example.com:2222/group/sub/repo.git'), {
    name: 'origin',
    label: 'gitlab.example.com/group/sub/repo',
    webUrl: 'https://gitlab.example.com/group/sub/repo',
  });
});

await check('https URL keeps an ordinary port', () => {
  assert.equal(
    toRemoteInfo('up', 'https://git.example.com:8443/team/repo.git').webUrl,
    'https://git.example.com:8443/team/repo',
  );
});

await check('local remotes get no link and no filesystem path', () => {
  for (const url of [
    'file:///tmp/upstream.git',
    '/tmp/upstream.git',
    '../upstream.git',
    'C:\\repo\\upstream.git',
    'C:/repo/upstream.git',
  ]) {
    const info = toRemoteInfo('origin', url);
    assert.equal(info.webUrl, null);
    assert.equal(info.label, 'origin');
    assert.equal(JSON.stringify(info).includes('/tmp'), false);
    assert.equal(JSON.stringify(info).includes('repo'), false);
  }
});

console.log('# ref and path validation');

await check('rejects refs git would read as options or ranges', () => {
  for (const ref of ['--upload-pack=evil', '-x', 'a..b', '', 'HEAD\nls']) assert.equal(isSafeRef(ref), false, ref);
  for (const ref of ['HEAD', 'main', 'origin/main', '445cb08', 'v1.0.0']) assert.equal(isSafeRef(ref), true, ref);
});

await check('rejects paths that shift the rev:path split', () => {
  for (const path of ['-x', 'a:b', '', 'a\nb']) assert.equal(isSafePath(path), false, path);
  for (const path of ['package.json', 'src/pages/index.tsx']) assert.equal(isSafePath(path), true, path);
});

const root = mkdtempSync(join(os.tmpdir(), 'starbloom-verify-'));
try {
  console.log('# repository flows');

  const bare = join(root, 'upstream.git');
  const viewer = join(root, 'viewer');
  const worker = join(root, 'worker');
  // Pin the bare repo's HEAD: without -b it defaults to `master` on machines
  // that do not set init.defaultBranch, but only `main` is pushed below, so a
  // clone would end up with no local branch.
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', bare]);
  execFileSync('git', ['init', '-q', '-b', 'main', viewer]);
  commit(viewer, 'initial');
  git(viewer, 'remote', 'add', 'origin', `file://${bare}`);
  git(viewer, 'push', '-q', '-u', 'origin', 'main');
  execFileSync('git', ['clone', '-q', bare, worker]);

  await check('a clone lists main and origin/main, with no bare origin entry', async () => {
    assert.deepEqual(await listBranches(worker), { isGit: true, local: ['main'], remote: ['origin/main'] });
  });

  await check('ahead/behind is zero before fetching', async () => {
    const status = await readStatus(viewer);
    assert.equal(status.available, true);
    assert.equal(status.ahead, 0);
    assert.equal(status.behind, 0);
    assert.equal(status.remote.label, 'origin');
  });

  // The other clone commits and pushes; the viewer has to fetch to see it.
  commit(worker, 'from the other clone');
  git(worker, 'push', '-q');

  await check('fetch moves origin/main and behind counts the new commit', async () => {
    const result = await fetchRemote(viewer, {});
    assert.equal(result.remote, 'origin');
    assert.ok(result.durationMs >= 0);
    const status = await readStatus(viewer);
    assert.equal(status.behind, 1);
    assert.equal(status.ahead, 0);
  });

  await check('a second fetch on the same project answers BUSY', async () => {
    const firstCall = fetchRemoteOnce(viewer, {});
    assert.throws(
      () => fetchRemoteOnce(viewer, {}),
      (err) => err.code === 'BUSY',
    );
    await firstCall;
  });

  const lonely = join(root, 'lonely');
  execFileSync('git', ['init', '-q', '-b', 'main', lonely]);
  commit(lonely, 'alone');

  await check('a repo without a remote reports no remote and no upstream', async () => {
    const status = await readStatus(lonely);
    assert.equal(status.remote, null);
    assert.equal(status.available, false);
    assert.deepEqual(await listBranches(lonely), { isGit: true, local: ['main'], remote: [] });
  });

  await check('fetching a repo without a remote fails as NO_REMOTE', async () => {
    await assert.rejects(
      () => fetchRemote(lonely, {}),
      (err) => err.code === 'NO_REMOTE',
    );
  });

  await check('fetching an unknown remote fails as INVALID_REMOTE', async () => {
    await assert.rejects(
      () => fetchRemote(viewer, { remote: 'nope' }),
      (err) => err.code === 'INVALID_REMOTE',
    );
  });

  const unreachable = join(root, 'unreachable');
  execFileSync('git', ['init', '-q', '-b', 'main', unreachable]);
  commit(unreachable, 'initial');
  git(unreachable, 'remote', 'add', 'origin', 'https://127.0.0.1:1/nope.git');

  await check('an unreachable remote fails as NETWORK', async () => {
    await assert.rejects(
      () => fetchRemote(unreachable, {}),
      (err) => err.code === 'NETWORK',
    );
  });

  console.log('# timeline');

  const history = join(root, 'history');
  execFileSync('git', ['init', '-q', '-b', 'main', history]);
  commit(history, 'first');
  // A body with blank lines and a subject with the old parser's delimiter
  // must not shift the fields of the commits around them.
  git(
    history,
    ...identity,
    'commit',
    '-q',
    '--allow-empty',
    '-m',
    'second | with pipe',
    '-m',
    'body line\n\nmore body',
  );
  commit(history, 'third');

  await check('timeline is oldest first with every field aligned', async () => {
    const { commits, hasMore } = await readTimeline(history, { ref: 'main' });
    assert.deepEqual(
      commits.map((c) => c.message),
      ['first', 'second | with pipe', 'third'],
    );
    assert.equal(hasMore, false);
    for (const c of commits) {
      assert.match(c.sha, /^[0-9a-f]{40}$/);
      assert.equal(c.shortSha, c.sha.slice(0, 7));
      assert.equal(c.authorName, 'verify');
      assert.equal(c.authorEmail, 'verify@example.com');
      assert.ok(!Number.isNaN(Date.parse(c.date)), c.date);
    }
    assert.deepEqual(commits[0].parents, []);
    assert.deepEqual(commits[2].parents, [commits[1].sha]);
  });

  await check('a limited timeline keeps the newest commits and reports hasMore', async () => {
    const { commits, hasMore } = await readTimeline(history, { ref: 'main', limit: 2 });
    assert.deepEqual(
      commits.map((c) => c.message),
      ['second | with pipe', 'third'],
    );
    assert.equal(hasMore, true);
  });

  await check('timeline honors repository mailmap aliases without changing commit history', async () => {
    const mapped = join(root, 'mapped-history');
    execFileSync('git', ['init', '-q', '-b', 'main', mapped]);
    const commitAs = (name, email, subject) =>
      git(mapped, '-c', `user.name=${name}`, '-c', `user.email=${email}`, 'commit', '-q', '--allow-empty', '-m', subject);
    commitAs('Alias One', 'one@example.invalid', 'first alias');
    commitAs('Alias Two', 'two@example.invalid', 'second alias');
    commitAs('Separate Person', 'two@example.invalid', 'same email, different name');
    commitAs('Unmapped', 'unmapped@example.invalid', 'unmapped author');

    const before = await readTimeline(mapped);
    assert.deepEqual(
      before.commits.map((c) => [c.authorName, c.authorEmail]),
      [
        ['Alias One', 'one@example.invalid'],
        ['Alias Two', 'two@example.invalid'],
        ['Separate Person', 'two@example.invalid'],
        ['Unmapped', 'unmapped@example.invalid'],
      ],
    );
    writeFileSync(
      join(mapped, '.mailmap'),
      [
        'Canonical Person <canonical@example.invalid> <one@example.invalid>',
        'Canonical Person <canonical@example.invalid> Alias Two <two@example.invalid>',
        '',
      ].join('\n'),
    );
    // The timeline explicitly uses mailmap even when the user's Git log display disables it.
    git(mapped, 'config', 'log.mailmap', 'false');
    const statusBefore = git(mapped, 'status', '--porcelain');
    const after = await readTimeline(mapped);
    assert.deepEqual(
      after.commits.map((c) => [c.authorName, c.authorEmail]),
      [
        ['Canonical Person', 'canonical@example.invalid'],
        ['Canonical Person', 'canonical@example.invalid'],
        ['Separate Person', 'two@example.invalid'],
        ['Unmapped', 'unmapped@example.invalid'],
      ],
    );
    assert.deepEqual(
      after.commits.map(({ authorName, authorEmail, ...commit }) => commit),
      before.commits.map(({ authorName, authorEmail, ...commit }) => commit),
    );
    const limited = await readTimeline(mapped, { limit: 3 });
    assert.equal(limited.hasMore, true);
    assert.deepEqual(limited.commits, after.commits.slice(-3));
    assert.equal(git(mapped, 'show', '-s', '--format=%an <%ae>', before.commits[0].sha), 'Alias One <one@example.invalid>');
    assert.equal(git(mapped, 'status', '--porcelain'), statusBefore);
  });

  await check('timeline rejects a ref git would read as an option', async () => {
    await assert.rejects(
      () => readTimeline(history, { ref: '--output=/tmp/x' }),
      (err) => err.code === 'INVALID_REF',
    );
  });
} finally {
  rmSync(root, { recursive: true, force: true });
}

console.log(`\n${passed} checks passed.`);
