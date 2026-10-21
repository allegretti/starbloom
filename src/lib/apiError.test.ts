import { describe, expect, it } from 'vitest';
import { GitError } from '../../server/git.mjs';
import { queryString, toApiError } from './apiError';

describe('toApiError', () => {
  it.each([
    ['INVALID_REF', 400],
    ['NO_GIT', 503],
    ['NOT_A_REPO', 409],
    ['TIMEOUT', 500],
    ['GIT', 500],
  ] as const)('maps %s to %i', (code, status) => {
    expect(toApiError(new GitError(code), 'msg').status).toBe(status);
  });

  it('uses GIT/500 for unknown errors', () => {
    const { status, body } = toApiError(new Error('boom'), 'msg');
    expect(status).toBe(500);
    expect(body).toEqual({ error: 'msg', code: 'GIT' });
  });

  it('never leaks stderr (it may hold a URL with credentials)', () => {
    const secret = 'https://user:token@host/org/repo.git';
    const { body } = toApiError(new GitError('NETWORK', `fatal: ${secret}`), 'Could not read');
    expect(JSON.stringify(body)).not.toContain('token');
    expect(JSON.stringify(body)).not.toContain('host');
    expect(body.error).toBe('Could not read');
  });
});

describe('queryString', () => {
  it('returns a non-empty string', () => expect(queryString('main', 'x')).toBe('main'));
  it('falls back on empty, array or undefined', () => {
    expect(queryString('', 'x')).toBe('x');
    expect(queryString(['a', 'b'], 'x')).toBe('x');
    expect(queryString(undefined, 'x')).toBe('x');
  });
});
