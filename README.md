# Agent Console

A web app for talking with Claude and Copilot and handing them work. It is the front end of [ai-testing](https://github.com/LukaRelic/ai-testing), where the agents' workflows live.

- **Chat** with Claude, Copilot or both. Each chat is an issue labelled `chat`, and the agents answer in its comments.
- **Turn an answer into a task.** Have it planned first, or give it straight to one agent.
- **Follow the work:** what needs you, what is in progress and what is finished. You approve plans on GitHub. Once the other agent has approved a result, it merges by itself or waits for you, depending on the repository's settings.

There is no server. The app runs in the browser and talks only to GitHub's API.

## Use it

```sh
npm ci
npm run dev
```

Sign in with a [fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new?name=agent-console&expires_in=90&issues=write&pull_requests=read) for the repository the agents work in. Select that repository under “Only select repositories”. It needs issues (read and write) and pull requests (read). It must belong to the repository's owner, because the agents listen to nobody else.

The repository needs the workflows from ai-testing, including `chat.yml`.

## Security

- The token stays in the browser: until the tab closes, or until you sign out if you choose to stay signed in. Every page on the same web address could read it, so host the app only beside pages you trust.
- In a public repository, anyone can read the chats and tasks.
- Messages are sanitized, and a content security policy blocks connections to anything but GitHub's API.

## Develop

```sh
npm run demo    # try it with a stand-in for GitHub, no token needed
npm run check   # types, tests and build
```
