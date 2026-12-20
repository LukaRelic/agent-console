import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import type { Worker } from './model.ts';

export interface Draft {
  title: string;
  description: string;
  chat: number | undefined;
}

const WORKERS: { value: Worker; name: string; hint: string }[] = [
  { value: 'plan', name: 'Plan it first', hint: 'For anything bigger. Claude writes a plan, you approve it, then both agents build it.' },
  { value: 'claude', name: 'Claude', hint: 'Builds it directly. Good when there are design choices to make.' },
  { value: 'copilot', name: 'Copilot', hint: 'Builds it directly. Good for small, well-defined changes.' },
];

interface Props {
  draft: Draft;
  onCreate: (title: string, description: string, worker: Worker) => Promise<void>;
  onClose: () => void;
}

export function NewTask({ draft, onCreate, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(draft.title);
  const [description, setDescription] = useState(draft.description);
  const [worker, setWorker] = useState<Worker>('plan');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onCreate(title.trim(), description, worker);
    } catch (reason) {
      setError((reason as Error).message);
      setBusy(false);
    }
  };

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="new-task">
      <form onSubmit={submit}>
        <h1 id="new-task">New task</h1>
        <label>
          Title
          <input value={title} onChange={(e) => setTitle(e.target.value)} required pattern=".*\S.*" />
        </label>
        <label>
          What should be built?
          <textarea rows={9} value={description} onChange={(e) => setDescription(e.target.value)} required />
        </label>
        <p className="hint">The agent works from this text, not from the chat, so include every decision that matters.</p>
        <fieldset className="workers">
          <legend>Who does it?</legend>
          {WORKERS.map(({ value, name, hint }) => (
            <label key={value}>
              <input type="radio" name="worker" checked={worker === value} onChange={() => setWorker(value)} />
              <span>
                {name}
                <small>{hint}</small>
              </span>
            </label>
          ))}
        </fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="quiet" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? 'Starting…' : 'Start task'}</button>
        </div>
      </form>
    </dialog>
  );
}
