import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import type { Session } from './github.ts';
import { REPOSITORY_PATTERN } from './RepositoryPicker.tsx';
import { loadRepositories } from './session.ts';

const TOKEN_PAGE =
  'https://github.com/settings/personal-access-tokens/new?name=agent-console&expires_in=90&issues=write&pull_requests=read';

interface Props {
  saved: Session | undefined;
  /** `remember` is left out when the session was already saved. */
  onSignIn: (session: Session, remember?: boolean) => Promise<void>;
}

export function SignIn({ saved, onSignIn }: Props) {
  const [repo, setRepo] = useState(saved?.repo ?? loadRepositories()[0] ?? '');
  const [token, setToken] = useState('');
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(saved !== undefined);
  const [error, setError] = useState('');
  const resumed = useRef(false);

  const attempt = async (session: Session, keep?: boolean) => {
    setBusy(true);
    setError('');
    try {
      await onSignIn(session, keep);
    } catch (reason) {
      setError((reason as Error).message);
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!saved || resumed.current) return;
    resumed.current = true;
    void attempt(saved);
  });

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    void attempt({ repo: repo.trim(), token: token.trim() }, remember);
  };

  return (
    <main className="signin">
      <form onSubmit={submit}>
        <h1>Agent Console</h1>
        <p>Talk with Claude and Copilot, then hand them the work.</p>
        <label>
          Repository
          <input value={repo} onChange={(e) => setRepo(e.target.value)} required pattern={REPOSITORY_PATTERN} list="repositories" title="owner/name" />
          <datalist id="repositories">{loadRepositories().map((name) => <option key={name} value={name} />)}</datalist>
        </label>
        <label>
          GitHub token
          <input type="password" value={token} onChange={(e) => setToken(e.target.value)} required autoComplete="off" />
        </label>
        <p className="hint">
          <a href={TOKEN_PAGE} target="_blank" rel="noreferrer">Create a token on GitHub</a>. Choose “Only select
          repositories” and pick every one you want to open here. It needs issues (read and write) and pull requests (read).
        </p>
        <label className="check">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Stay signed in on this device
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Connecting…' : 'Sign in'}</button>
        <p className="hint">The token stays in this browser and is sent only to GitHub.</p>
      </form>
    </main>
  );
}
