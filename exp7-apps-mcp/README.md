# exp7-apps-mcp: your Exp7 apps, for an agent on your computer

Matthew's direction (2026-12-30): an app made in the composer should be one an agent can work with, through an MCP server that runs on the person's own
computer, set up by the agent when the person wants it. The composer's MCP makes apps; this one uses them. There is one server for all of a person's apps, so
there is one key to type, one thing to connect, and no program comes with an app: an app is run sealed, as the platform runs it.

An app is off till you switch it on, and is then **only read** till you allow changes.

This is Exp7's own code in Exp7's independently maintained fork of Unreal Engine. It contains no engine code; the fork's `LICENSE.md` and `LICENSE.txt` (the
Unreal EULA) stay at the repository's root.

## What an agent gets

| Tool | What it does |
|---|---|
| `list_apps` | The apps in the person's app repo: id, name, whether an agent may ask it, and for one that is on, what it gives, what it says of each, and when it was last backed up. |
| `budget_days`, `todo_count`, ... | One for each thing an app that is on gives and describes, named by the app and the thing, with what it takes. |
| `ask_app` | Asks one app for one thing it gives, described or not: `{ app: "budget", name: "days", value: { from: "2027-01-01", to: "2027-01-07" } }`. The answer comes with when the app's data was last backed up. |

What an app gives is what it offers other apps, `exp7.offer(name, f)` (`exp7-composer-mcp/README.md`). The app's own code answers, so a number is the one the app shows.
What it says of each is the offer's third argument, `{ says, takes, changes }`, which the composer's agent writes with the app. One that is not whole is left out, and `list_apps` says why (`why_not`). What says that it
`changes` the app has a tool only when you allow changes. The tools are as the apps last said when they ran; an agent's host is told when they change.

## An app more than one person changes

When you add someone to an app in Exp7 (platform 1.8.240), or join one, each of you can use an agent of your own, set up as below on your own computer, with your own key code. Yours reads
everyone's copies out of their app repos, puts them together with the platform's own code, and writes only your copy, in your repo. The others get it as they get what you change by hand. An app you
joined has an id of its own, such as `budget_with_someone_1a2b` (`list_apps` says it), and is switched on by that. Once you are taken off, your agent is refused too.

## Set it up

You need Node 22 or newer, GitHub's program `gh` signed in (`gh auth login`), and an app you opened in Exp7 while signed in, so that it has a backup. It runs on a Mac or on Linux.

```
cd exp7-apps-mcp && npm install && npm run build
node dist/server.js --home ~/Exp7/apps-mcp --set-key        # you, in a terminal: paste the key code, which is not shown
node dist/server.js --home ~/Exp7/apps-mcp --on budget      # an agent may ask this app; every app is off till then
node dist/server.js --home ~/Exp7/apps-mcp --on budget --changes      # and change it; without --changes it may only read again
node dist/server.js --home ~/Exp7/apps-mcp --status
```

The key code is in Exp7: open an app, then its account menu, **Copy key code**. Never paste it in a chat.

Then connect the agent, with full paths (`which node`, `which gh`). For Claude Desktop, under `mcpServers` in its config; for one that reads TOML, such as Grok's `~/.grok/config.toml`:

```toml
[mcp_servers.exp7-apps]
command = "/opt/homebrew/bin/node"
args = ["/full/path/exp7-apps-mcp/dist/server.js", "--home", "/Users/you/Exp7/apps-mcp", "--platform", "you/exp7-app-data", "--gh", "/opt/homebrew/bin/gh"]
```

The composer (`exp7-composer-mcp`) opens your layouts with the same key, from this same folder.

`--off budget` switches an app off, `--forget-key` takes the key away, for the composer too. Both hold from the next question on; an app that is already running with its data is ended within 5 minutes.

## How it works

1. It reads `layouts/ID.json` and `exp7-app-v1/apps/layout_ID/atlas.sealed.json` in the app repo, through `gh`. It looks at each question whether they changed.
2. The backup is opened here, as the platform opens it (`src/backup.ts`).
3. The app runs out of sight, by the platform's own code: `npm run build` takes it out of the lean file as it is there (`build/build-lean.mjs`), so the two can't drift apart.
4. An app that works with others (`exp7.app`, `exp7.apps`) reaches those that are on, and no others.
5. If the app changes its data while it answers, that is kept only when you allow changes for this app and the app says that what was asked `changes` it. It is then sealed as the platform seals it, and put over the backup it
   was made from. If the backup changed meanwhile, all of it is done again on the new one, so nothing of yours is written over. Otherwise the answer is that nothing was done, and that copy is thrown away.
6. Exp7 takes the change in by itself, within seconds when the app is open (1.8.235; within a minute in 1.8.234), if you changed nothing meanwhile. If you did, it asks which to keep. An older Exp7 asks each time.

Every change is a commit in your app repo, so the backup before it is there too, and a line in `changes.log` in your `--home` folder: when, which app, and what was asked.

The data is as old as its last backup. Exp7 sends one a few seconds after a change while it is open and online.

The composer on the same computer can read an app's data through this too, for its Preview (`exp7-composer-mcp`, My real data): only of apps that are on, and it can change nothing, `--changes` or not.

## What keeps it apart

- **An app's code** runs in a process with no environment but the time zone, no files, no other programs (Node's `--permission`) and no network: `sandbox-exec` on a Mac, a network
  namespace on Linux. If that can't be had, the app is not run. In that process each box has a context with the platform's page for apps in it, and what it says is taken as not trusted.
- **What it writes** is that one file of an app that you allow, and nothing else. A change made through an app that another one asked is not saved.
- **The key** is typed in a terminal and kept in `key.json`, in a folder only your user can open. It is in no answer and no log. It is not hidden from your own user: a program that runs as
  you, an agent with a shell among them, could read that file, as it could any of yours.
- **What an app says of itself is read by the agent.** It is held to one line of plain text of a set length, and to a small part of JSON Schema. It is still the words of whoever made the app: switch on apps you trust.
- **What an app answers goes to the agent**, and so to whoever runs its model. Switch on only what you want it to see.
- It has no online form, and the online composer does not have these tools.

## Tests

`cd exp7-jrender && node tests/run.mjs appsmcp`. Every app, name and number in them is made up, and the backups are sealed by the platform's own code.
