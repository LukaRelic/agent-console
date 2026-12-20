import { beforeEach, expect, test } from 'vitest';
import { forgetSession, loadRepositories, loadSession, saveSession } from '../src/session.ts';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

test('switching keeps the token where the person chose to keep it', () => {
  saveSession({ token: 't', repo: 'o/a' }, false);
  saveSession({ token: 't', repo: 'o/b' });
  expect(JSON.stringify({ ...localStorage })).not.toContain('token');
  expect(loadSession()).toEqual({ token: 't', repo: 'o/b' });

  saveSession({ token: 't', repo: 'o/a' }, true);
  saveSession({ token: 't', repo: 'o/b' });
  expect(sessionStorage.length).toBe(0);
  expect(loadSession()?.repo).toBe('o/b');
});

test('the latest repository comes first and is still known after signing out', () => {
  saveSession({ token: 't', repo: 'o/a' }, true);
  saveSession({ token: 't', repo: 'o/b' });
  forgetSession();
  expect(loadSession()).toBeUndefined();
  expect(loadRepositories().slice(0, 2)).toEqual(['o/b', 'o/a']);
});
