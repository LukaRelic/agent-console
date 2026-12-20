import type { Agent, Comment, Issue, Pull } from './github.ts';

export type Author = 'you' | Agent | 'system';
export type Worker = 'plan' | Agent;

export interface Message {
  id: number;
  author: Author;
  to: Agent[];
  text: string;
  html: string;
  at: string;
  working: boolean;
}

export const AGENTS: Agent[] = ['claude', 'copilot'];
export const agentName: Record<Agent, string> = { claude: 'Claude', copilot: 'Copilot' };

const TASK_MARKER = '<!-- agent-console-task -->';
const CLAUDE_DONE = /^\*\*Claude (finished|encountered)/;
const STOPPED = /^(No pull request was opened|No plan was opened|There is no plan yet|Copilot was not assigned)/;
/** The chat workflows time out after 10 minutes, so a later answer isn't coming. */
const ANSWER_LIMIT_MS = 12 * 60_000;

export const addressed = (body: string) => AGENTS.filter((agent) => new RegExp(`@${agent}\\b`).test(body));
export const compose = (text: string, to: Agent[]) => `${to.map((agent) => `@${agent}`).join(' ')}\n\n${text.trim()}`;

/** Turns an issue's comments into messages. Strangers' comments are left out, as the agents don't see them either. */
export function toMessages(comments: Comment[], owner: string): Message[] {
  return comments.flatMap((comment): Message[] => {
    const base = { id: comment.id, to: [], html: comment.body_html ?? '', at: comment.created_at, working: false };
    const { body } = comment;
    switch (comment.user?.login) {
      case owner:
        return [{ ...base, author: 'you', to: addressed(body), text: body.replace(/^(@(claude|copilot)\s*)+/, '').trim() }];
      case 'claude[bot]': {
        const working = !CLAUDE_DONE.test(body);
        // Claude's finished comments start with a status line and a rule.
        return [{ ...base, author: 'claude', text: working ? body : body.replace(/^[\s\S]*?\n---\n/, '').trim(), working }];
      }
      case 'github-actions[bot]': {
        const author = body.startsWith('**Copilot**') ? 'copilot' : 'system';
        return [{ ...base, author, text: body.replace(/^\*\*Copilot\*\*\s*/, '').trim() }];
      }
      default:
        return [];
    }
  });
}

/** The agents that still owe an answer to the last message sent to them. */
export function awaiting(messages: Message[], now: number): Agent[] {
  return AGENTS.filter((agent) => {
    const asked = messages.findLastIndex((message) => message.author === 'you' && message.to.includes(agent));
    const question = messages[asked];
    if (!question || now - Date.parse(question.at) > ANSWER_LIMIT_MS) return false;
    return !messages.slice(asked + 1).some((reply) => reply.author === agent && !reply.working);
  });
}

const hasLabel = (issue: Issue, label: string) => issue.labels.some(({ name }) => name === label);
export const isChat = (issue: Issue) => hasLabel(issue, 'chat');

const WORKERS: Worker[] = ['plan', 'claude', 'copilot'];
const workerOf = (issue: Issue) => WORKERS.find((worker) => hasLabel(issue, `agent:${worker}`));
export const isTask = (issue: Issue) =>
  !isChat(issue) &&
  (workerOf(issue) !== undefined || hasLabel(issue, 'plan-task') || (issue.body ?? '').includes(TASK_MARKER));

export type Status = 'approve-plan' | 'approve-tests' | 'merge' | 'decide' | 'answer' | 'working' | 'reviewing' | 'queued' | 'done' | 'cancelled';

export interface Task {
  issue: Issue;
  worker: Worker | undefined;
  status: Status;
  pull: Pull | undefined;
}

const closes = (pull: Pull, issue: number) =>
  new RegExp(`\\b(close[sd]?|fix(e[sd])?|resolve[sd]?)\\s+([\\w.-]+/[\\w.-]+)?#${issue}\\b`, 'i').test(pull.body ?? '');

const labelled = (pull: Pull, label: string) => pull.labels.some(({ name }) => name === label);

/** `recent` holds the repository's latest comments, newest first. */
export function toTask(issue: Issue, pulls: Pull[], recent: Comment[]): Task {
  const worker = workerOf(issue);
  const pull = pulls.find((candidate) => closes(candidate, issue.number));
  const last = recent.find((comment) => comment.issue_url.endsWith(`/issues/${issue.number}`));
  const stopped = last?.user?.login === 'github-actions[bot]' && STOPPED.test(last.body);
  let status: Status;
  if (issue.state === 'closed') status = issue.state_reason === 'not_planned' ? 'cancelled' : 'done';
  // The platform's review loop adds these labels when it needs a person.
  else if (pull && labelled(pull, 'needs-you')) status = 'decide';
  else if (pull && labelled(pull, 'approve-tests')) status = 'approve-tests';
  else if (pull && labelled(pull, 'ready-to-merge')) status = 'merge';
  // Copilot opens its pull request as a draft when it starts, not when it finishes.
  else if (pull && !pull.draft) status = worker === 'plan' ? 'approve-plan' : 'reviewing';
  else if (stopped) status = 'answer';
  else if (worker) status = 'working';
  else status = hasLabel(issue, 'plan-task') ? 'queued' : 'answer';
  return { issue, worker, status, pull };
}

export const taskBody = (description: string, chat: number | undefined) =>
  `${description.trim()}\n\n${chat === undefined ? '' : `Discussed in #${chat}.\n\n`}${TASK_MARKER}`;

export function titleFrom(text: string): string {
  const line = text.trim().split('\n')[0]?.replace(/^[#>*\-\s]+/, '').trim() ?? '';
  return line.length > 70 ? `${line.slice(0, 69).trimEnd()}…` : line;
}
