import { createServer } from 'node:http';

// A small stand-in for GitHub's API, so the app can be tried without a token or
// real agents. Agents answer after a few seconds. The token "bad" is rejected,
// ai-testing has tasks, attendance-app is empty, and other repositories can't be written to.

interface Row {
  id: number;
  issue: number;
  login: string;
  body: string;
  at: number;
}

const REPO = '/repos/LukaRelic/ai-testing';
const labels = (...names: string[]) => names.map((name) => ({ name }));
const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const render = (markdown: string) =>
  markdown
    .split(/\n\n+/)
    .map((part) => (part === '---' ? '<hr>' : `<p>${escape(part).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>`))
    .join('\n');

const REPOSITORY = /^\/repos\/(LukaRelic\/[\w.-]+)/;

export function fakeGitHub(answerAfterMs: number) {
  const issue = (number: number, title: string, names: string[], state = 'open', body = 'Build it.') => ({
    number, title, body, state, state_reason: state === 'closed' ? 'completed' : null,
    html_url: `https://github.com/LukaRelic/ai-testing/issues/${number}`, labels: labels(...names),
  });
  const issues = [
    issue(24, 'Show an error when the port is taken', ['agent:copilot']),
    issue(23, 'Save notes to disk', ['plan-task']),
    issue(22, 'Store notes in memory', ['agent:claude', 'plan-task']),
    issue(21, 'A notes app with reminders', ['agent:plan']),
    issue(20, 'Recipe planner for two households', [], 'open', 'Plan our meals.\n\n<!-- agent-console-task -->'),
    issue(7, 'Reject an invalid PORT', ['agent:copilot'], 'closed'),
  ];
  const pulls = [
    { number: 30, title: 'Plan: notes', body: 'Closes #21', draft: false, labels: [], html_url: 'https://github.com/LukaRelic/ai-testing/pull/30' },
    { number: 31, title: 'Store notes', body: 'Closes #22', draft: false, labels: labels('needs-you'), html_url: 'https://github.com/LukaRelic/ai-testing/pull/31' },
  ];
  const rows: Row[] = [];
  const add = (number: number, login: string, body: string) => {
    const row = { id: rows.length + 1, issue: number, login, body, at: Date.now() };
    rows.push(row);
    return row;
  };
  add(20, 'claude[bot]', '**Claude finished @LukaRelic\'s task in 40s** —— View job\n\n---\n\n1. Who can edit the plan? **a)** Both households (recommended) **b)** Only you');
  add(20, 'github-actions[bot]', 'There is no plan yet. If Claude asked questions above, answer in a comment.');
  const comment = (row: Row) => ({
    id: row.id, body: row.body, body_html: render(row.body), created_at: new Date(row.at).toISOString(), user: { login: row.login },
    html_url: `https://github.com/LukaRelic/ai-testing/issues/${row.issue}`, issue_url: `https://api.github.com${REPO}/issues/${row.issue}`,
  });

  const answer = (number: number, body: string) => {
    if (body.includes('@claude')) {
      const row = add(number, 'claude[bot]', 'Claude Code is working…');
      setTimeout(() => {
        row.body = '**Claude finished @LukaRelic\'s task in 35s** —— View job\n\n---\n\nStart with one list that both of you can edit. Leave reminders for later.';
      }, answerAfterMs);
    }
    if (body.includes('@copilot')) {
      setTimeout(() => add(number, 'github-actions[bot]', '**Copilot**\n\nI agree with a small start. I would store the list in SQLite.'), answerAfterMs * 2);
    }
  };

  return createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    let text = '';
    for await (const chunk of request) text += String(chunk);
    const input = text ? (JSON.parse(text) as { title: string; body: string; labels: string[] }) : undefined;
    const reply = (status: number, data: unknown) => {
      response.writeHead(status, {
        'content-type': 'application/json',
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*, authorization',
        'access-control-allow-methods': '*',
      });
      response.end(JSON.stringify(data));
    };
    const name = REPOSITORY.exec(url.pathname)?.[1];
    const route = `${request.method} ${url.pathname.replace(REPOSITORY, '')}`;
    const found = issues.find(({ number }) => number === Number(/\/issues\/(\d+)/.exec(route)?.[1]));

    if (request.method === 'OPTIONS') return reply(200, {});
    if (request.headers.authorization === 'Bearer bad') return reply(401, { message: 'Bad credentials' });
    if (route === 'GET /user') return reply(200, { login: 'LukaRelic' });
    if (route === 'GET ') return reply(200, { full_name: name, private: false, owner: { login: 'LukaRelic' } });
    if (name !== 'LukaRelic/ai-testing') {
      if (request.method === 'GET') return reply(200, []);
      if (name !== 'LukaRelic/attendance-app') return reply(403, { message: 'Resource not accessible by personal access token' });
    }
    if (route === 'POST /issues' && !input?.title) return reply(422, { message: 'Validation Failed' });
    if (route === 'GET /pulls') return reply(200, pulls);
    if (route === 'GET /issues/comments') return reply(200, rows.map(comment).reverse());
    if (route === 'GET /issues') {
      const wanted = url.searchParams.get('labels');
      return reply(200, issues.filter((item) => !wanted || item.labels.some(({ name }) => name === wanted)));
    }
    if (route === 'POST /issues' && input) {
      const created = issue(Math.max(...issues.map(({ number }) => number)) + 1, input.title, input.labels, 'open', input.body);
      issues.unshift(created);
      return reply(201, created);
    }
    if (found && route.endsWith('/comments')) {
      if (!input) return reply(200, rows.filter((row) => row.issue === found.number).map(comment));
      const row = add(found.number, 'LukaRelic', input.body);
      if (found.labels.some(({ name }) => name === 'chat')) answer(found.number, input.body);
      return reply(201, comment(row));
    }
    if (found && request.method === 'POST' && input) {
      found.labels.push(...labels(...input.labels));
      add(found.number, 'claude[bot]', 'Claude Code is working…');
      return reply(200, found.labels);
    }
    if (found && request.method === 'DELETE') {
      const name = decodeURIComponent(route.split('/').pop() ?? '');
      found.labels = found.labels.filter((label) => label.name !== name);
      return reply(200, found.labels);
    }
    return reply(404, { message: 'Not Found' });
  });
}
