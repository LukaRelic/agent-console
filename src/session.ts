import type { Session } from './github.ts';

const KEY = 'agent-console-session';
const REPOSITORIES = 'agent-console-repositories';

const holder = () => [sessionStorage, localStorage].find((storage) => storage.getItem(KEY) !== null);

export function loadSession(): Session | undefined {
  const saved = holder()?.getItem(KEY);
  return saved ? (JSON.parse(saved) as Session) : undefined;
}

/** Without `remember`, the session stays wherever it was saved before. */
export function saveSession(session: Session, remember?: boolean) {
  const storage = remember === undefined ? (holder() ?? sessionStorage) : remember ? localStorage : sessionStorage;
  forgetSession();
  storage.setItem(KEY, JSON.stringify(session));
  localStorage.setItem(REPOSITORIES, JSON.stringify([session.repo, ...loadRepositories().filter((repo) => repo !== session.repo)]));
}

export function forgetSession() {
  sessionStorage.removeItem(KEY);
  localStorage.removeItem(KEY);
}

/** The repositories used in this browser, the latest first. These are only names, so they outlive signing out. */
export function loadRepositories(): string[] {
  return JSON.parse(localStorage.getItem(REPOSITORIES) ?? '["LukaRelic/attendance-app","LukaRelic/ai-testing"]') as string[];
}
