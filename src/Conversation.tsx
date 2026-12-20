import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Agent, Comment, GitHub, Issue } from './github.ts';
import { cleanHtml } from './html.ts';
import { agentName, AGENTS, awaiting, toMessages, type Message, type Task } from './model.ts';
import type { Draft } from './NewTask.tsx';
import { usePolling } from './polling.ts';
import { statusText } from './WorkList.tsx';

interface Props {
  github: GitHub;
  owner: string;
  isPublic: boolean;
  issue: Issue | undefined;
  task: Task | undefined;
  onSend: (text: string, to: Agent[]) => Promise<void>;
  onRestart: (task: Task, answer: string) => Promise<void>;
  onMakeTask: (draft: Draft) => void;
}

const time = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function Conversation({ github, owner, isPublic, issue, task, onSend, onRestart, onMakeTask }: Props) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [text, setText] = useState('');
  const [to, setTo] = useState(AGENTS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const number = issue?.number;

  const refresh = useCallback(async () => {
    if (number === undefined) return;
    try {
      setComments(await github.comments(number));
      setError('');
    } catch (reason) {
      setError((reason as Error).message);
    }
  }, [github, number]);

  const messages = useMemo(() => toMessages(comments, owner), [comments, owner]);
  const waiting = task ? [] : awaiting(messages, Date.now());
  usePolling(refresh, waiting.length > 0 ? 6_000 : 30_000);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const canAnswer = task?.status === 'answer';
  const canSend = text.trim() !== '' && !busy && (canAnswer || to.length > 0);
  const submit = async () => {
    if (!canSend) return;
    setBusy(true);
    setError('');
    try {
      await (canAnswer ? onRestart(task, text) : onSend(text, to));
      setText('');
      await refresh();
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void submit();
  };

  return (
    <main className="talk">
      {issue && (
        <header className="title">
          <h1>{issue.title}</h1>
          <a href={issue.html_url} target="_blank" rel="noreferrer">Open on GitHub</a>
        </header>
      )}
      <div className="messages">
        {!issue && (
          <div className="empty">
            <h1>What do you want to build?</h1>
            <p>Talk it through with Claude, Copilot or both. When it’s clear, turn it into a task.</p>
          </div>
        )}
        {task?.issue.body && <div className="brief">{task.issue.body.replace(/<!--[\s\S]*?-->/g, '').trim()}</div>}
        {messages
          // In chats, the line below the messages already says who is working.
          .filter((message) => task || !message.working)
          .map((message) => (
            <Bubble
              key={message.id}
              message={message}
              onMakeTask={
                task || message.author === 'system'
                  ? undefined
                  : () => onMakeTask({ title: issue?.title ?? '', description: message.text, chat: number })
              }
            />
          ))}
        {waiting.map((agent) => (
          <p key={agent} className={`thinking ${agent}`} role="status">
            {agentName[agent]} is working on an answer. This usually takes a minute or two.
          </p>
        ))}
        <div ref={end} />
      </div>

      {error && <p className="error banner" role="alert">{error}</p>}
      {task && !canAnswer ? (
        <p className="state">
          {statusText[task.status]}
          {task.pull && <> · <a href={task.pull.html_url} target="_blank" rel="noreferrer">Open the pull request</a></>}
        </p>
      ) : (
        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <textarea
            aria-label="Message"
            placeholder={canAnswer ? 'Answer the questions above, for example 1a 2b' : 'Write a message'}
            rows={3}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
          />
          <div className="actions">
            {!canAnswer && (
              <fieldset>
                <legend>To</legend>
                {AGENTS.map((agent) => (
                  <label key={agent} className={`to ${agent}`}>
                    <input
                      type="checkbox"
                      checked={to.includes(agent)}
                      onChange={() => setTo(AGENTS.filter((other) => (other === agent) !== to.includes(other)))}
                    />
                    {agentName[agent]}
                  </label>
                ))}
              </fieldset>
            )}
            {isPublic && <span className="hint">Anyone can read chats and tasks in this public repository.</span>}
            <button className="primary" disabled={!canSend}>
              {busy ? 'Sending…' : canAnswer ? 'Answer and restart' : 'Send'}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}

const authorName = { you: 'You', claude: 'Claude', copilot: 'Copilot', system: 'Platform' };

function Bubble({ message, onMakeTask }: { message: Message; onMakeTask: (() => void) | undefined }) {
  const html = useMemo(() => cleanHtml(message.html), [message.html]);
  const to = message.to.map((agent) => agentName[agent]).join(' and ');
  return (
    <article className={`message ${message.author}`}>
      <header>
        <strong>{authorName[message.author]}</strong>
        {to && <span>to {to}</span>}
        <time dateTime={message.at}>{time.format(new Date(message.at))}</time>
      </header>
      {/* cleanHtml sanitizes this. */}
      <div className="content" dangerouslySetInnerHTML={{ __html: html }} />
      {onMakeTask && <button className="quiet" onClick={onMakeTask}>Turn into a task</button>}
    </article>
  );
}
