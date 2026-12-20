import { expect, test } from 'vitest';
import { explain } from '../src/github.ts';

test('a refused token points to its selected repositories', () => {
  expect(explain(403, 'Resource not accessible by personal access token', 'o/r')).toContain('o/r is among');
});

test('other refusals show GitHub’s own reason', () => {
  expect(explain(403, 'Issue creation is restricted', 'o/r')).toContain('Issue creation is restricted');
  expect(explain(403, 'API rate limit exceeded', 'o/r')).toContain('hourly limit');
});
