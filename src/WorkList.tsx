import type { Status, Task } from './model.ts';

export const statusText: Record<Status, string> = {
  'approve-plan': 'Plan ready for your approval',
  'approve-tests': 'Approve the tests on GitHub',
  merge: 'Approved by the other agent, ready to merge',
  decide: 'Needs your decision',
  answer: 'Needs your answer',
  working: 'In progress',
  reviewing: 'Being reviewed by the other agent',
  queued: 'Waiting for earlier tasks',
  done: 'Done',
  cancelled: 'Cancelled',
};
const workerText = { plan: 'Planner', claude: 'Claude', copilot: 'Copilot' };

export const NEEDS_YOU: Status[] = ['answer', 'approve-plan', 'approve-tests', 'merge', 'decide'];
const GROUPS: { title: string; statuses: Status[]; limit?: number }[] = [
  { title: 'Needs you', statuses: NEEDS_YOU },
  { title: 'In progress', statuses: ['working', 'reviewing', 'queued'] },
  { title: 'Finished', statuses: ['done', 'cancelled'], limit: 10 },
];

interface Props {
  tasks: Task[];
  loading: boolean;
  selected: number | undefined;
  onSelect: (issue: number) => void;
  onNew: () => void;
}

export function WorkList({ tasks, loading, selected, onSelect, onNew }: Props) {
  return (
    <aside className="work" aria-label="Work">
      <button className="secondary" onClick={onNew}>New task</button>
      {loading && <p className="hint">Loading…</p>}
      {!loading && tasks.length === 0 && <p className="hint">Tasks you hand to the agents will be listed here.</p>}
      {GROUPS.map(({ title, statuses, limit }) => {
        const group = tasks.filter(({ status }) => statuses.includes(status)).slice(0, limit);
        if (group.length === 0) return null;
        return (
          <section key={title}>
            <h2>{title}</h2>
            <ul>
              {group.map(({ issue, worker, status, pull }) => (
                <li key={issue.number} className={`task ${status}`}>
                  <button className="row" aria-current={issue.number === selected || undefined} onClick={() => onSelect(issue.number)}>
                    {issue.title}
                    <small>{[worker && workerText[worker], statusText[status]].filter(Boolean).join(' · ')}</small>
                  </button>
                  {pull && NEEDS_YOU.includes(status) && (
                    <a href={pull.html_url} target="_blank" rel="noreferrer">Open on GitHub</a>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </aside>
  );
}
