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
  await github.checkWriteAccess();
  return { github, repository };
}

export function App() {
  const [current, setCurrent] = useState<{ session: Session; connection: Connection }>();
  const [saved] = useState(loadSession);

  const open = async (session: Session, remember?: boolean) => {
    const connection = await connect(session);
    saveSession(session, remember);
    setCurrent({ session, connection });
  };

  if (current) {
    return (
      <Workspace
        key={current.session.repo}
        {...current.connection}
        onSwitch={(repo) => open({ token: current.session.token, repo })}
        onSignOut={() => {
          forgetSession();
          location.reload();
        }}
      />
    );
  }
  return <SignIn saved={saved} onSignIn={open} />;
}
