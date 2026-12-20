import { expect, test } from 'vitest';
import { cleanHtml } from '../src/html.ts';

test('dangerous and remote content is removed', () => {
  const html = cleanHtml('<p onclick="x()">Hi<img src="https://evil.test/x.png"></p><script>x()</script><a href="javascript:x()">a</a><form><input></form>');
  expect(html).toContain('Hi');
  expect(html).not.toMatch(/onclick|<img|<script|javascript:|<form/);
});

test('status lines that the app shows itself are removed', () => {
  expect(cleanHtml('<p><strong>Claude finished @me’s task</strong> —— <a href="https://x.test">View job</a></p><hr><p>Answer</p>')).toBe('<p>Answer</p>');
  expect(cleanHtml('<p>@claude @copilot</p><p>Hi</p>')).toBe('<p>Hi</p>');
  expect(cleanHtml('<p><strong>Copilot</strong></p><p>Hi</p>')).toBe('<p>Hi</p>');
  expect(cleanHtml('<p>Claude is nice</p>')).toBe('<p>Claude is nice</p>');
});

test('links open in a new tab without a referrer', () => {
  expect(cleanHtml('<a href="https://x.test">x</a>')).toMatch(/target="_blank".*rel="noreferrer"/);
});
