import { useState, type SubmitEvent } from 'react';
import { loadRepositories } from './session.ts';

export const REPOSITORY_PATTERN = '\\s*[\\w.\\-]+\\/[\\w.\\-]+\\s*';
const OTHER = 'other';

interface Props {
  current: string;
  onSwitch: (repo: string) => Promise<void>;
  onError: (message: string) => void;
}

export function RepositoryPicker({ current, onSwitch, onError }: Props) {
  const [adding, setAdding] = useState(false);
  const [target, setTarget] = useState<string>();
  const repositories = [...new Set([current, ...loadRepositories()])].sort();

  const open = async (repo: string) => {
    setTarget(repo);
    onError('');
    try {
      // This component is gone once it succeeds.
      await onSwitch(repo);
    } catch (reason) {
      onError(`${repo} can’t be opened. ${(reason as Error).message}`);
      setTarget(undefined);
    }
  };

  if (adding && target === undefined) {
    return (
      <form
        className="picker"
        onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
          event.preventDefault();
          const repo = String(new FormData(event.currentTarget).get('repo')).trim();
          setAdding(false);
          void open(repo);
        }}
      >
        <input name="repo" aria-label="Repository" placeholder="owner/name" required pattern={REPOSITORY_PATTERN} title="owner/name" autoFocus />
        <button className="secondary">Open</button>
        <button type="button" className="quiet" onClick={() => setAdding(false)}>Cancel</button>
      </form>
    );
  }
  return (
    <div className="picker">
      <select
        aria-label="Repository"
        value={target ?? current}
        disabled={target !== undefined}
        onChange={({ target: { value } }) => (value === OTHER ? setAdding(true) : void open(value))}
      >
        {[...new Set([...repositories, ...(target ? [target] : [])])].map((repo) => <option key={repo}>{repo}</option>)}
        <option value={OTHER}>Another repository…</option>
      </select>
      {target && <span className="hint" role="status">Opening…</span>}
    </div>
  );
}
