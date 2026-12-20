import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Connection } from './App.tsx';
import { Conversation } from './Conversation.tsx';
import type { Agent, Comment, Issue, Pull } from './github.ts';
import { compose, isChat, isTask, taskBody, titleFrom, toTask, type Task, type Worker } from './model.ts';
import { NewTask, type Draft } from './NewTask.tsx';
import { RepositoryPicker } from './RepositoryPicker.tsx';
import { usePolling } from './polling.ts';
import { NEEDS_YOU, WorkList } from './WorkList.tsx';

interface Overview {
  issues: Issue[];
  pulls: Pull[];
  recent: Comment[];
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface Props extends Connection {
  onSwitch: (repo: string) => Promise<void>;
  onSignOut: () => void;
}

export function Workspace({ github, repository, onSwitch, onSignOut }: Props) {
  const [overview, setOverview] = useState<Overview>();
  const [selected, setSelected] = useState<number>();
  const [draft, setDraft] = useState<Draft>();
  const [error, setError] = useState('');
  const [switchError, setSwitchError] = useState('');
  const [pane, setPane] = useState<'chats' | 'talk' | 'work'>('talk');

  const refresh = useCallback(async () => {
    try {
      const [issues, pulls, recent] = await Promise.all([github.issues(), github.pulls(), github.recentComments()]);
      const newest = Math.max(0, ...issues.map(({ number }) => number));
      setOverview((before) => ({
        // GitHub's list can lag behind an issue that was only just created here.
        issues: [...(before?.issues.filter(({ number }) => number > newest) ?? []), ...issues],
        pulls,
        recent,
      }));
      setError('');
    } catch (reason) {
      setError((reason as Error).message);
    }
  }, [github]);
  usePolling(refresh, 30_000);

  const chats = (overview?.issues ?? []).filter((issue) => isChat(issue) && issue.state === 'open');
  const tasks = useMemo(
    () => (overview ? overview.issues.filter(isTask).map((issue) => toTask(issue, overview.pulls, overview.recent)) : []),
    [overview],
  );
  const needsYou = tasks.filter(({ status }) => NEEDS_YOU.includes(status)).length;

  useEffect(() => {
    document.title = needsYou ? `(${needsYou}) Agent Console` : 'Agent Console';
  }, [needsYou]);

  const select = (number: number | undefined) => {
    setSelected(number);
    setPane('talk');
  };
  const open = (created: Issue) => {
    setOverview((now) => now && { ...now, issues: [created, ...now.issues] });
    select(created.number);
  };

  const send = async (text: string, to: Agent[]) => {
    if (selected !== undefined) {
      await github.comment(selected, compose(text, to));
      return;
    }
    const created = await github.createIssue(titleFrom(text), 'A conversation with the agents.', ['chat']);
    await github.comment(created.number, compose(text, to));
    open(created);
  };

  const restart = async ({ issue, worker }: Task, answer: string) => {
    const label = `agent:${worker ?? 'plan'}`;
    await github.comment(issue.number, answer.trim());
    if (worker) await github.removeLabel(issue.number, label);
    // The agents ignore comments that aren't older than the label that starts them.
    await sleep(2000);
    await github.addLabel(issue.number, label);
    await refresh();
  };

  const createTask = async (title: string, description: string, worker: Worker) => {
    const created = await github.createIssue(title, taskBody(description, draft?.chat), [`agent:${worker}`]);
    setDraft(undefined);
    open(created);
  };

  return (
    <div className="workspace" data-pane={pane}>
      <header className="top">
        <strong>Agent Console</strong>
        <RepositoryPicker current={repository.full_name} onSwitch={onSwitch} onError={setSwitchError} />
        <a href={`https://github.com/${repository.full_name}`} target="_blank" rel="noreferrer">GitHub</a>
        <button className="quiet" onClick={onSignOut}>Sign out</button>
      </header>
      {(switchError || error) && <p className="error banner" role="alert">{switchError || error}</p>}

      <nav className="chats" aria-label="Chats">
        <button className="primary" onClick={() => select(undefined)}>New chat</button>
        <ul>
          {chats.map((chat) => (
            <li key={chat.number}>
              <button className="row" aria-current={chat.number === selected || undefined} onClick={() => select(chat.number)}>
                {chat.title}
              </button>
            </li>
          ))}
        </ul>
        {overview && chats.length === 0 && <p className="hint">Your chats will be listed here.</p>}
      </nav>

      <Conversation
        key={selected ?? 'new'}
        github={github}
        owner={repository.owner.login}
        isPublic={!repository.private}
        issue={overview?.issues.find(({ number }) => number === selected)}
        task={tasks.find(({ issue }) => issue.number === selected)}
        onSend={send}
        onRestart={restart}
        onMakeTask={setDraft}
      />

      <WorkList
        tasks={tasks}
        loading={!overview}
        selected={selected}
        onSelect={select}
        onNew={() => setDraft({ title: '', description: '', chat: undefined })}
      />

      <div className="tabs" role="group" aria-label="View">
        {([['chats', 'Chats'], ['talk', 'Conversation'], ['work', needsYou ? `Work (${needsYou})` : 'Work']] as const).map(
          ([name, text]) => (
            <button key={name} aria-pressed={pane === name} onClick={() => setPane(name)}>{text}</button>
          ),
        )}
      </div>
      {draft && <NewTask draft={draft} onCreate={createTask} onClose={() => setDraft(undefined)} />}
    </div>
  );
}
