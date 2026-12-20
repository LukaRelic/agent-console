export type Agent = 'claude' | 'copilot';

export interface Session {
  token: string;
  repo: string;
}

export interface Issue {
  number: number;
  title: string;
  body: string | null;
  state: 'open' | 'closed';
  state_reason: string | null;
  html_url: string;
  labels: { name: string }[];
  pull_request?: unknown;
}

export interface Comment {
  id: number;
  body: string;
  body_html?: string;
  created_at: string;
  html_url: string;
  issue_url: string;
  user: { login: string } | null;
}

export interface Pull {
  number: number;
  title: string;
  body: string | null;
  draft: boolean;
  labels: { name: string }[];
  html_url: string;
}

export interface Repository {
  full_name: string;
  private: boolean;
  owner: { login: string };
}

const API: string = import.meta.env.VITE_GITHUB_API ?? 'https://api.github.com';

export function explain(status: number, message: string, repo: string): string {
  if (status === 401) return 'GitHub rejected the token. It may have expired or been revoked.';
  if (status === 403 && /rate limit/i.test(message)) return 'GitHub’s hourly limit is used up. Try again later.';
  // Any token can read a public repository, so one for the wrong repository fails only here, when writing.
  if (status === 403 && /not accessible by personal access token/i.test(message)) {
    return `GitHub refused this token. On GitHub, check that ${repo} is among the token’s selected repositories, and that it has issues (read and write) and pull requests (read).`;
  }
  if (status === 404) return 'GitHub can’t find this. Check the repository name, and that the token has access to it.';
  return `GitHub answered with an error: ${message}`;
}

class GitHubError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export class GitHub {
  private readonly session: Session;
  constructor(session: Session) {
    this.session = session;
  }

  private async request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${API}${path}`, {
        method,
        cache: 'no-store',
        headers: {
          // "full" adds comments rendered as HTML.
          accept: 'application/vnd.github.full+json',
          authorization: `Bearer ${this.session.token}`,
          'x-github-api-version': '2022-11-28',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new Error('GitHub can’t be reached. Check your connection.');
    }
    const data = (await response.json().catch(() => ({}))) as T & { message?: string };
    if (!response.ok) throw new GitHubError(response.status, explain(response.status, data.message ?? '', this.session.repo));
    return data;
  }

  private repo<T>(path: string, method?: string, body?: unknown): Promise<T> {
    return this.request<T>(`/repos/${this.session.repo}${path}`, method, body);
  }

  user = () => this.request<{ login: string }>('/user');
  repository = () => this.repo<Repository>('');
  pulls = () => this.repo<Pull[]>('/pulls?state=open&per_page=100');
  recentComments = () => this.repo<Comment[]>('/issues/comments?sort=created&direction=desc&per_page=100');

  /**
   * Any token can read a public repository, so reading proves nothing. This asks
   * for an issue without a title, which GitHub refuses to create: as invalid when
   * the token may write, and as forbidden when it may not.
   */
  async checkWriteAccess(): Promise<void> {
    try {
      await this.repo('/issues', 'POST', {});
    } catch (error) {
      if (!(error instanceof GitHubError) || error.status !== 422) throw error;
    }
  }

  /** Chats are also fetched separately, so that busy tasks don't push them off the list. */
  async issues(): Promise<Issue[]> {
    const [chats, recent] = await Promise.all([
      this.repo<Issue[]>('/issues?labels=chat&state=open&sort=updated&per_page=50'),
      this.repo<Issue[]>('/issues?state=all&sort=updated&per_page=100'),
    ]);
    const byNumber = new Map([...chats, ...recent].map((issue) => [issue.number, issue]));
    return [...byNumber.values()].filter((issue) => !issue.pull_request);
  }

  async comments(issue: number): Promise<Comment[]> {
    const all: Comment[] = [];
    for (let page = 1; ; page++) {
      const batch = await this.repo<Comment[]>(`/issues/${issue}/comments?per_page=100&page=${page}`);
      all.push(...batch);
      if (batch.length < 100) return all;
    }
  }

  createIssue = (title: string, body: string, labels: string[]) =>
    this.repo<Issue>('/issues', 'POST', { title, body, labels });
  comment = (issue: number, body: string) => this.repo<Comment>(`/issues/${issue}/comments`, 'POST', { body });
  addLabel = (issue: number, label: string) => this.repo(`/issues/${issue}/labels`, 'POST', { labels: [label] });
  removeLabel = (issue: number, label: string) =>
    this.repo(`/issues/${issue}/labels/${encodeURIComponent(label)}`, 'DELETE');
}
