import type { Session } from './github.ts';

const KEY = 'agent-console-session';

export function loadSession(): Session | undefined {
  const saved = sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
  return saved ? (JSON.parse(saved) as Session) : undefined;
}

export function saveSession(session: Session, remember: boolean) {
  forgetSession();
  (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(session));
}

export function forgetSession() {
  sessionStorage.removeItem(KEY);
  localStorage.removeItem(KEY);
}
