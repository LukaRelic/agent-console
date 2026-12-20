import { useState } from 'react';
import { GitHub, type Repository, type Session } from './github.ts';
import { forgetSession, loadSession, saveSession } from './session.ts';
import { SignIn } from './SignIn.tsx';
import { Workspace } from './Workspace.tsx';

export interface Connection {
  github: GitHub;
  repository: Repository;
}

async function connect(session: Session): Promise<Connection> {
  const github = new GitHub(session);
  const [user, repository] = await Promise.all([github.user(), github.repository()]);
  if (user.login !== repository.owner.login) {
    throw new Error(`The agents listen only to ${repository.owner.login}, but this token belongs to ${user.login}.`);
  }
  return { github, repository };
}

export function App() {
  const [connection, setConnection] = useState<Connection>();
  const [saved] = useState(loadSession);

  if (connection) {
    return (
      <Workspace
        {...connection}
        onSignOut={() => {
          forgetSession();
          location.reload();
        }}
      />
    );
  }
  return (
    <SignIn
      saved={saved}
      onSignIn={async (session, remember) => {
        const next = await connect(session);
        if (remember !== undefined) saveSession(session, remember);
        setConnection(next);
      }}
    />
  );
}
