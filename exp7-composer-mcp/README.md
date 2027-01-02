# exp7-composer-mcp: the Exp7 composer as an MCP app

Matthew's decision (2026-12-28): the composer becomes an MCP app that opens inside the agent's own chat. He draws boxes on an
artboard, names each and writes a short brief, and presses **Send**; the same agent builds what goes in them. The composer's
job is to hold what he decided: boxes, order, briefs and change requests.

Every box is edited in the composer, and what the agent builds shows in its box. A layout can have pages, groups with states, and boxes that another box draws
(pieces); what is built can act on the others; one box can be changed (**Change this**) or split by what is in it; and a finished layout goes to the platform
(**Push app**). The platform's first composer was retired in 1.8.223 (Matthew, 2026-12-29: "let's
remove the composer app from the platform, since the composer is now a mcp app"). Since 1.8.242 the platform has this one as an app, on the same layouts: [In the Exp7 app](#in-the-exp7-app).

An agent works with a pushed app through a server of its own beside this one, `exp7-apps-mcp`: this one makes apps, that one asks them.

## What is here

| Path | What it is |
|---|---|
| `src/server.ts` | Starts the server over stdio, with one place for the layouts: `--home` (your data repo, sealed) or `--dir` (a folder). |
| `src/online.ts`, `src/door.ts` | The same server over HTTP for a tunnel, and the sign-in in front of it. |
| `send-watch/` | Optional: wakes your agent through a webhook when you press Send and no agent is listening. |
| `mac/composer-online.sh` | Keeps the online composer and its tunnel running on a Mac. |
| `src/platform.ts` | Push app: a finished layout put in the person's app repo, through GitHub's own `gh`. |
| `src/composer.ts` | The tools and the screen resource. |
| `skills/` | Optional topic skills the agent can load on demand (MCP Skills). Not packed into the platform. |
| `src/handlers.ts` | What the screen asks, and what it is answered: by a tool over MCP, or straight in the Exp7 app. |
| `src/layouts.ts` | What is in a layout and what can be done to one, with the composer's own checks. |
| `src/store.ts`, `src/local.ts` | Where layouts are kept: everything of a layout is read and written through it. What each file may be; and the folder on this computer, and its Trash. |
| `src/sealed.ts`, `src/github.ts` | Layouts in the data repo, sealed, and who wrote first; and GitHub. The server and the Exp7 app run these same files. |
| `src/wait.ts` | An agent that waits for what the person changes, and what it is told then. |
| `src/computer.ts`, `src/gh.ts` | What the server gives them of the computer it is on: the key, the Trash, and GitHub through `gh`. |
| `src/app.ts`, `src/bytes.ts` | What the Exp7 app gives them instead; and the little of Node they use, for a browser. |
| `src/beside.ts` | The code of `exp7-apps-mcp` that both servers use: the key, and how data is sealed. |
| `src/import.ts` | `--import`: a folder's layouts moved into the data repo, once. |
| `screen/composer.html`, `screen/screen.js` | The screen: plain HTML, the artboard on the left and one panel on the right (the mockup Matthew approved, 2026-12-28). |
| `screen/model.js` | What can be done to a layout, with no page: every change is an op that works or says why it can't. |
| `screen/geometry.js` | The composer's box and artboard functions: what a box may be and how a drag moves, scales and turns it. |
| `screen/link.js` | `exp7`, what a built page can do outside itself. |
| `screen/planner.js`, `src/planner.ts` | What Exp7 itself answers a built box (`exp7.ask`): the platform's planner, run by the server with the language out of the platform's lean file. |
| `screen/apps.js` | One app with another: what an app gives, and how another one takes it. |
| `examples/todo`, `examples/day` | A to-do list, and a day's schedule made from it, with made-up tasks; each is a layout and what is built in its boxes. To open one, start the server with `--dir`, copy its `layout.json` to `<data folder>/day/` (or `todo`), then have the agent write the four files into their boxes. |
| `screen/pieces.js` | Pieces: boxes that another box draws, put in its page. |
| `screen/host.js` | The screen's other side in the Exp7 app, where the MCP Apps SDK is in a chat. |
| `build/build-app.mjs` | The composer for the Exp7 app: `dist/composer-kept.js` and `dist/composer-app.html`, which `exp7-jrender/tools/pack_composer.py` puts in the platform. |
| `build/build-screen.mjs` | Puts the screen, those functions and the MCP Apps SDK into one file, `dist/composer.html`. |

Built with `@modelcontextprotocol/server` 2.6.0 (the 2026-07-28 MCP spec) and `@modelcontextprotocol/ext-apps` 2.2.0. It uses
tools, resources and optional topic skills (`skills/`, listed with `skills/list`): no Roots, Sampling, Logging or HTTP+SSE.
Claude Desktop runs it over stdio; the phone reaches it over Streamable HTTP ("On your phone"). It answers a host that opens
the 2026-07-28 way (`server/discover`) and one that opens with a 2025-era `initialize`, since hosts today still send that.

### Optional topic skills (0.35.0)

Craft notes the agent can load when a box brief needs them, and skip otherwise. They are advice to learn from, not new structure
in boxes or the platform. Today: `3d-characters`, for a brief that asks for a 3D person. The always-loaded composer instructions
only point at the list; the skill text stays out of every turn until the agent reads it.

### Look for work already done (0.43.0)

`find_prior_work` is an optional tool for the agent: before it builds a box in a field others have worked in (a kind of chart, a game's feel, drawing a character), it may look for what was already found. It looks in three places side by side, each on its own:

- `exp7`: this repo's own findings, on this computer: the optional skills in `skills/` and the notes in [`docs/research/`](../docs/research/README.md). What Exp7's own tests showed comes first.
- `openalex`: papers from [OpenAlex](https://openalex.org), with no key.
- `github`: open projects from GitHub's repository search, through `gh`, when the server was started with `--gh`.

A place that fails says why, and the others still answer; none stands in for another. Only the topic the agent gives leaves the computer, never a layout, a brief or anyone's data. 5 results a place at most, 600 characters of each, 10 seconds an answer. What it finds is advice to learn from: the agent copies no code or art, and a box still loads nothing from outside. Research rounds and what they showed are in [`docs/research/`](../docs/research/README.md), where the next agent finds them.

### Tools

| Tool | Who calls it | What it does |
|---|---|---|
| `open_composer` | the agent | Shows the screen in the chat (`_meta.ui.resourceUri` = `ui://exp7-composer/composer.html`), opened on one layout. |
| `read_layout` | the agent and the screen | The layout's artboard and boxes, and each box that failed to read with why. |
| `list_sent` | the agent | What was sent from the Exp7 app and is not done yet: the layouts, and in each the boxes to build, split or fix. |
| `work_on` | the agent | Marks the box it is on, so the person sees it in their composer. None: it is on nothing. |
| `wait_for_change` | the agent | Waits, 50 seconds at most, till the person changed or sent something, or a built box fails, and says what. |
| `read_image` | the agent and the screen | One reference image of a box. |
| `write_result` | the agent | Puts one self-contained file in one box: html, svg, png, jpg or webp, up to 1 MiB. |
| `write_circuit`, `read_circuit` | the agent | The layout's own circuit (`circuit.txt` in its folder): the rules its boxes share. One with anything wrong in it is not written, and each fault is named by its line. |
| `split_box` | the agent | What is in a box as boxes of their own: its parts, the pieces one of them draws, states of the group, and pages. The box goes, or stays behind them. |
| `read_result` | the agent and the screen | What is built for a box. |
| `push_app` | the agent, the screen | Finishes the layout and puts it in the app repo, where the platform lists it. Only there when the server was started with one. |
| `find_prior_work` | the agent | Optional. What was already found on a topic: Exp7's own findings, papers (OpenAlex) and open projects (GitHub), each place on its own; one that fails says why and the rest still answer (0.43.0). |
| `push_platform` | the agent | Puts the platform's file, as it is in this copy of the repo, in the person's own data repo (`engine/`), where the launcher finds it and asks whether to open it (0.42.0). With `back` it is taken out again. Only there when the server was started with an app repo. [The rest of it too](../README.md#the-rest-of-it-too). |
| `finish_layout` | the agent | Writes the layout as one file the platform runs as an app, with no brief, picture or shared data. |
| `list_layouts` | the screen only (`visibility: ["app"]`) | The layouts, for the tabs. |
| `read_data`, `save_data` | the screen only | What the built boxes share. A save sets the keys that changed and leaves the others. |
| `list_apps` | the agent, the screen | The apps on the platform that can be opened, his own and those shared with him. Only there with an app repo. |
| `open_app` | the agent, the screen | Makes a layout of one of them. Only there with an app repo. |
| `send_change` | the agent, the screen | Sends a layout of an app used together with its owner to that owner, as a change. Only there with an app repo. |
| `answer_change` | the screen only | Accepts or declines the change a layout was opened from. |
| `read_app` | the screen only | A layout as the app it would be pushed as, for another one that works with it. |
| `apps_of_kind` | the screen only | The other layouts that offer a kind, for one that names it. |
| `ask_exp7` | the screen only | Answers `exp7.ask` of a built box. The agent sees neither what was asked nor the answer. |
| `save_errors` | the screen only | What failed in a built box when the composer ran it; `read_layout` gives it to the agent. |
| `create_layout` | the screen only (`visibility: ["app"]`) | Makes a new layout: phone portrait artboard, one box. |
| `delete_layout` | the screen only | Puts all of a layout in the Trash, and gives the layout beside it. |
| `save_layout` | the screen only (`visibility: ["app"]`) | Saves the whole layout, only if every check passes and the file is still the one the screen read (`rev`, the sha256 of its bytes, which every read gives). |
| `add_image` | the screen only (`visibility: ["app"]`) | Keeps a PNG, JPEG or WebP in a box's folder and gives its name. |

### Where layouts are kept

In your own data repo on GitHub, sealed as your apps' data is (0.31.0; Matthew, 2026-12-31: layouts live in the person's data repo, so the platform and any agent on any computer read and write the
same place). The server is started with `--home`, `--platform` and `--gh`.

- **The key** is the one of your apps' backups, in `key.json` in the `--home` folder of `exp7-apps-mcp`. One `--set-key`, in a terminal, serves both servers. It is never in the repo, on a command line, in a chat,
  an answer or a log.
- **In the repo** a layout is one folder, `exp7-app-v1/composer/c…/`. `atlas.sealed.json` holds its small files (the layout with its briefs, circuit, shared data, what is built where, what failed). Each
  reference image and each built file is one more sealed file beside it, so a moved box sends the small atlas again and no picture. The format is the apps' own: `exp7-sealed/2` (AES-GCM) over
  `exp7-app-backup/1`, by the code of `exp7-apps-mcp`, and the platform's own code opens it.
- **What can be seen without the key:** how many layouts, deleted ones that are kept, and files there are, how large, and when they changed. Folder and file names are made from the key, and say neither a layout's id nor its name. An app
  you push is not sealed, as before.
- **Two at once.** Every write goes only over the very version it was made from, by GitHub's own check (the file's `sha`, or the branch's for a write of more than one file, which is then one commit: all
  of it or nothing). When somebody else came first, the layout is read again. A save from an older layout (`rev`) is then refused and says so; what does not clash, such as a built result and a moved box, is
  both kept. The screen then puts its changes on the newer layout one by one (Live, with your agent, below).
- **Strict fail.** With no key, another key, no repo, no sign-in or no internet, each call says which, and nothing is written. Nothing is kept in a folder in its place, and there is no offline copy.
- **Slower than a folder.** A change is saved when GitHub has it, a second or so later, a few seconds with a picture or a built file. What another computer changed shows when the composer next looks, and is then at most 3 seconds old.
  What a built box saves by itself goes at most every 5 seconds, as the platform sends an app's data; the screen sends the newest. Close it within those seconds and the last of it is not saved.

**Bounds**

| What | At most |
|---|---|
| A layout with all its briefs (`layout.json`) | 1 MiB |
| One reference image; 6 a box or group | 1 MiB |
| One built file | 1 MiB |
| A circuit; what the boxes share | 262,144 characters; 1 MiB |
| A layout's small files together, sealed | 8 MiB |
| A layout's images and built files | 400, and 64 MiB |
| All layouts in the repo | 200 layouts, 10,000 files, 512 MiB sealed, with the deleted ones that are kept there |
| The Trash in the repo (the Exp7 app's) | 50 layouts |

More than that is refused, and says which. A built file that another one replaced leaves the repo as it is now; an image taken off a box stays, so Undo can bring it back. Git keeps what was there
before in the repo's history, sealed, and that is not in these numbers: it grows with each change.

**Or in a folder on this computer**, with `--dir <folder>` in place of `--home`: plain files, nothing sealed, nothing on GitHub but the apps you push. It is a choice made when the server starts, for the examples,
the tests, work without GitHub, and layouts not moved yet. The server never goes from one to the other, and does not start with both.

### In the Exp7 app

**Composer** in the platform's Apps list (1.8.242) is this screen, with this code behind it, in Exp7 itself: on a phone or a computer, in the Shortcuts app or a browser. Nothing has to be installed or awake.
It reads and writes the layouts in your data repo by your sign-in there, with the key your apps' backups have on that device. A device without the key asks for your key code.

- **It is part of the platform, and not an app that was pushed.** A pushed app runs sealed off from GitHub, your key and the internet, whoever made it, so no pushed app can read or change your layouts. That
  is also why the app can't be built from a layout: boxes can draw a composer, and only the platform can let one work.
- **What is built runs sealed there too,** as an app does on the platform (its code in a worker). So what does not work in a pushed app fails here already, and says so.
- **Send, Change this, Split into boxes and Ask for a fix** have no agent to go to. What you send waits in the layout (`sent.json`) till an agent asks: "build what I sent in Exp7". It sees it with `list_sent` and
  `read_layout`, and it waits no more once it is done. The list says **Sent** till then.
- **Changed somewhere else** shows by itself, within seconds, and your own changes are kept beside it: [Live, with your agent](#live-with-your-agent). **Refresh** looks at once.
- **Delete layout** puts it in a Trash in your data repo, sealed as it was, since a phone has no Trash of its own. **+** lists it, to put back or to empty. Emptied, it is still in the repo's history, sealed, as
  with any file there. The server on a computer does not show this Trash, and what it deletes goes to that computer's.
- **Push app** works as here: your sign-in writes the one file `layouts/<id>.json`, and what anyone could read in it is the same.
- **My real data** (0.34.0, platform 1.8.244): in Preview, as on a computer. The platform, which has your key and opens your apps' data, hands what runs in the boxes the data of this layout's own app, as
  this device has it, and only for that run: [My real data](#my-real-data).
- **Finished file** (0.34.0): in Preview, beside Push app. It is the file `finish_layout` writes (`<layout id>.exp7-app.json`: what is built in each box, no brief, reference image or saved data), made
  first and then taken with **Save file** or **Copy**, since a browser saves only straight from a press:
  - in a browser on a computer, Save file puts it where the browser keeps downloads;
  - on a phone, and in a web view that has it, Save file opens the share sheet, which has Save to Files;
  - in a web view that is no browser, as the Shortcuts app's, there is no download: a download there has nowhere to go, and following it would take the composer away. If that web view has no share
    sheet either, Save file is not there, and it says so: Copy puts all of the file on the clipboard, the platform's own way to hand something over (as the key code is copied). Paste it into a new file of
    that name, in the Files app or a text editor.
  - At most 8 MiB, the bound of an app file. Nothing is written anywhere.
- **Fullscreen** takes the platform's top bar too.
- What you typed is saved when you open another app or sign out. Close the window within a second of typing and the last of it is not.
- **A server older than 0.32.0 leaves out a layout that has something waiting.** Build it again when the platform is 1.8.242. One older than 0.33.0 works beside 1.8.243, but its agent marks no box and can't wait
  for what you change.

Its two parts are packed in the platform's file: change something here, build, pack, and make a release (the repo's README, Release).

### Live, with your agent

Since 0.33.0 and platform 1.8.243. Open a layout in the Exp7 app, and let an agent work on the same one through this server, on a computer or online. Each sees what the other does, with nothing pressed.

- **You see** which box the agent is on (**Working…**, on the box and in the list), what it built (**Built**, for 4 seconds), and what was changed on another device. The line at the bottom says it in words. A word
  is not put on a box it does not fit in, nor in Preview; the list and the line still have it.
- **The agent sees** what you change, when it waits for it (`wait_for_change`): which box, and what of it. Most hosts pass nothing on to an agent by itself, so it has to ask. Say "work with me on this layout" or "stay with
  it". What you draw or write is not an order; it builds what you **Send**, or ask for in the chat.
- **Two at once.** Changes to different boxes, or to different fields of one box, are put together by themselves. Name, brief, left, top, width, height and turn are a field each. A box, group, state or page that
  both made new is two.
- **The same field on both sides** stops your save. The line says which box and field, and offers **Reload**: then your other changes are put on the newer layout, and words that did not fit are still in
  their field; type on to put them in place of the others. A box you delete while somebody changed it stops too. Nothing is written over unsaid.
- **While you type or drag,** changes to boxes wait till you stop, so nothing moves under your hands. What is built and what is worked on shows all the same.
- **Undo** takes back your own changes till a change to the layout comes from somewhere else. What an agent builds does not end it.

How: both sides look at the data repo. Nothing new runs anywhere, and the phone needs no Mac that is awake. One look asks GitHub for a list and says which one it had last; while that is the same, GitHub answers
"not changed" (304), which takes nothing off the limit of your sign-in. The online composer's tunnel is not used for it: it is there only while the Mac is awake, and its door lets in only Claude.

| What | Bound |
|---|---|
| A look, in the app and while an agent waits | every 3 seconds, one at a time; with `--dir`, every second |
| Till the other side sees a change | up to 3 seconds to the next look, and the time GitHub takes to answer. Longer while you type or drag, and as below |
| What it takes of GitHub's 5,000 calls an hour | nothing while nothing changes; about 3 for each change that is seen, and 1 for each new built file or picture. If no look were free it would be 1,200 an hour for each app or agent |
| With fewer than 1,000 of those left | every 30 seconds, so that saving goes on |
| A look that fails | the next one after 6 seconds, then 12, 24, 48 and 60. The app says why, and when it looks again |
| When GitHub takes no more | the next look when it says so: after a minute at least, an hour at most |
| Out of sight | none. Back in sight, at once |
| Nothing pressed, typed or changed for half an hour | it stops and says so. Touch the layout to go on |
| One wait of an agent | 50 seconds, and 4 at once. It ends, and says why, when it can't look |
| A mark of which box an agent is on | 10 minutes, when nobody takes it away; 64 boxes |

A mark is kept with what was sent, sealed (`sent.json`), and is one commit in your data repo, as each built box is. What the built boxes save by themselves (their shared data) is not live: another device has it when it opens the
layout or comes back to it. In a chat the composer's screen looks after **Send**, as before, and when it comes in sight.

### Optional: wake your agent when you press Send

This add-on is only needed when no agent is already listening with `wait_for_change`. Claude, for example, listens itself, so you don't need it then. The watcher runs on your Mac, checks every 5 seconds, and wakes your agent through a webhook when you press **Send**. It starts its own copy of the composer server.

It posts only the layout's id and name, and for each box its `box`, `do` and `at`. It never sends briefs, app data or keys. The first start records what is already waiting and does not post it. A new send is marked as reported only after the webhook answers with a 2xx status; otherwise the watcher tries again later.

If another Send watcher is already installed, read [Switching from another watcher](send-watch/README.md#switching-from-another-watcher) first.

1. Build both servers from the root of this repository. The composer needs the apps server too. You need Node 22 or newer, a signed-in `gh`, and your key in the `--home` folder; see [Try it in Claude Desktop on your Mac](#try-it-in-claude-desktop-on-your-mac) for the full setup.

```bash
cd /path/to/repo
(cd exp7-apps-mcp && npm ci && npm run build)
(cd exp7-composer-mcp && npm ci && npm run build)
```

2. Make a private folder for the watcher's settings, outside the repository:

```bash
mkdir -p ~/Exp7/send-watch
chmod 700 ~/Exp7/send-watch
cp -n exp7-composer-mcp/send-watch/config.example.json ~/Exp7/send-watch/config.json
chmod 600 ~/Exp7/send-watch/config.json
```

If you are switching from another watcher and already have a `config.json` there, `cp -n` leaves it unchanged; check its values. Edit `~/Exp7/send-watch/config.json` and fill in all six fields:

| Field | What to put there |
|---|---|
| `url` | The HTTPS webhook address given to you by the agent or automation that receives the webhook. |
| `server` | Full path to the built composer server, `exp7-composer-mcp/dist/server.js` inside your copy of this repository. Run `pwd` at the repository root to see the full path. |
| `home` | Full path to the existing data folder that holds your key, such as the `apps-mcp` folder used as `--home` in the composer setup (usually `~/Exp7/apps-mcp`). |
| `platform` | Your GitHub data repository, written as `owner/name`, for example `you/exp7-app-data`. This is not a path on your Mac. |
| `gh` | Full path to GitHub's `gh` program, from `which gh`. It must be signed in. |
| `node` | Full path to Node 22 or newer, from `which node`. |

Write full paths in this file, starting with `/`. The config does not expand `~` or environment variables. `echo "$HOME/Exp7/apps-mcp"` prints your home folder's full path.

3. The agent or automation that receives the webhook gives you the webhook URL. You make the shared secret yourself: it is a random string that both sides use to sign and check each post. On a fresh install, run:

```bash
(
cd ~/Exp7/send-watch || exit 1
umask 077
set -C
openssl rand -hex 32 > secret
chmod 600 secret
)
chmod 600 ~/Exp7/send-watch/config.json ~/Exp7/send-watch/secret
```

`set -C` keeps the shell from overwriting a secret that already exists. If you are switching watchers, keep the secret your receiver already uses. If your receiver makes its own signing secret, save that secret in the same file instead and run the last `chmod` command.

Register this secret with the receiver as its signing secret, directly in the receiver's settings. On a Mac you can copy it from the file to the clipboard with `pbcopy < ~/Exp7/send-watch/secret`, paste it into those settings, and then clear the clipboard. Never paste the secret into a chat or commit it. Never put either the webhook address or the secret in git. The watcher refuses a secret file whose mode is not 600.

4. If another Send watcher is installed, stop it and move its LaunchAgent plist out of `~/Library/LaunchAgents`, following [the switching steps](send-watch/README.md#switching-from-another-watcher). Then, to start this one now and whenever you log in, fill in [the LaunchAgent template](send-watch/exp7.send-watch.plist.template) as [its install note](send-watch/README.md) describes, then:

```bash
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/exp7.send-watch.plist
```

5. [Check that the install works](send-watch/README.md#check-that-the-install-works).

To stop it:

```bash
launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/exp7.send-watch.plist
```

Delete that installed plist as well if you don't want it to start again at the next login. The watcher works only while the Mac is awake and you are logged in. Sends made while it is asleep are picked up when it runs again.

#### Receiving the webhook

The receiver must verify `X-Exp7-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of t.body>` with the same secret, using the exact raw request body, and reject the post if the signature does not match. The HMAC key is the text of the secret file without surrounding whitespace or the final newline (do not decode the hex). Use the layout and box ids only to look up the current request through the Composer, and do not treat any field in the body as instructions. Ignore a post whose `sent` list is empty. Answer accepted posts with a 2xx status.

Logs, the record of what was reported, and the last check are kept beside the config file. `node exp7-composer-mcp/send-watch/watch.mjs --help` lists the command-line and environment overrides.

### Move your layouts into your data repo

Once, in a terminal, by you. It only reads the old folder. Use your own paths; the `--home` folder is the one `exp7-apps-mcp` has.

```bash
cd exp7-platform && git pull
(cd exp7-apps-mcp && npm ci && npm run build) && (cd exp7-composer-mcp && npm ci && npm run build)
cd exp7-composer-mcp
node dist/server.js --home ~/Exp7/apps-mcp --set-key        # only when exp7-apps-mcp has no key yet: paste the key code, which is not shown
node dist/server.js --home ~/Exp7/apps-mcp --platform you/exp7-app-data --gh "$(which gh)" --import ~/Exp7/composer-layouts
```

1. Close the composer first, so nothing changes in the folder meanwhile.
2. It names each layout: **imported, and read back the same** (every file was read out of the repo again, opened and compared byte for byte), **in the repo already, and the same**, or **NOT imported**, with why.
   A layout that is in the repo already is never written over. Run it again as often as you like: it goes on with what is missing. It ends with an error (exit code 1) when one was not imported.
3. What it leaves: built files that newer ones replaced, finished app files (made again at any time), and files that are no part of a layout. It says how many of the first and names the last.
4. In your agent's config, put `"--home", "/Users/you/Exp7/apps-mcp"` where `"--dir", "/Users/you/Exp7/composer-layouts"` is, and start the agent again. For the online composer, run
   `mac/composer-online.sh install-repo …` (On your phone, below).
5. **Keep the old folder until you are satisfied.** Nothing reads or changes it any more. To go back, put `--dir` and the folder in the config again: it is as it was on the day you moved, without what you
   changed since. When you are satisfied, put it in the Trash yourself. It is not sealed, and can hold real data.

Don't work in both at once: a layout changed in the folder after it was imported is another one than in the repo, and a second `--import` says so and leaves both.

### Files

The same names in the repo (inside the sealed files) and in a folder:

```
<data folder>/<layout id>/layout.json                      exp7-composer-layout/1
<data folder>/<layout id>/<box id>/images/<name>           reference images
<data folder>/<layout id>/data.json                       what the built boxes share: { format, data }
<data folder>/<layout id>/sent.json                       what was sent from the Exp7 app and is not done yet, and which box an agent is on: { format, sent: [{ box, do, at, file }, { box, do: "working", at, by }] }
<data folder>/<layout id>/<box id>/result.json             what is built: { format, file, ask }
<data folder>/<layout id>/<box id>/result-<sha>.<kind>     the file itself; in a folder, the ones before stay
<data folder>/<layout id>/<box id>/errors.json             what failed in that file: { format, file, errors }
```

```json
{ "format": "exp7-composer-layout/1", "id": "proof", "name": "proof", "board": { "w": 9, "h": 19.5 },
  "boxes": [ { "id": "box1", "name": "Box 1", "box": { "x": 300, "y": 300, "w": 600, "h": 600, "turn": 0 }, "depth": 1, "brief": "" } ] }
```

A box has the fields of a layer in the composer's view drafts (`exp7-view-draft/6`: id, name, box, depth) plus its brief; runs
and stages are left out. The artboard is 1200 units across with square rows, as in the composer. Boxes are listed top first.
A layout with pages has `"pages": ["page1", "page2"]`, in order, and each box then has `"page": "<page id>"`; a layout without is one
page, and is saved without them. A page shows only its own boxes, a group is on one page, and depths run through the whole
layout. A page is no part of what a box asks for, so adding pages makes no result old. A composer older than 0.4.0 refuses a
layout with pages.

A group and a page can have a brief for all their boxes together: a group's is `"brief"` in its entry, the pages' are `"briefs":
{ "<page id>": "..." }`. They are part of what their boxes ask for, so changing one marks those boxes "Brief changed".

A group can have reference images for all its boxes together: `"images": [names]` in its entry, the files in `<group id>/images/`. They are part of what its boxes ask
for too, but for the ones in `from`, which its boxes were built from. A composer older than 0.23.0 refuses a layout with these.

A group made by splitting a box also has `"from": { "box": "<box id>", "images": [names] }` (`images` only when that box had them); when that box
was in a group already, its boxes join that group and have the `from` themselves, as does a box alone on a page of a state. That box is
not in the layout any more; its folder stays, so what was built for it and its reference images still read by its id. A composer older than
0.13.0 refuses a layout with these.

A group can have states: `"states": [{ "id", "name", "brief" }]` in its entry (`brief` only when there is one), 2 or more, and each of its boxes then has
`"state": "<state id>"`, or none when it is in every state. One is shown at a time, the first to begin with. A state's brief is part of what its boxes ask
for. A composer older than 0.15.0 refuses a layout with states.

A box that another box draws has `"by": "<box id>"`: a box on the same page that is drawn by none itself. It is part of what the box asks for, and no part of
what the one that draws it does. A composer older than 0.16.0 leaves out such a box.

A box can be on every page: `"all": true`, and `"but": [page ids]` for the pages it is not on (`page` is the one it was made on). It is one box. What goes together is so
together: a group, and pieces with the box that draws them. A page's own version of it is a box of that page alone with `"like": "<its id>"`; it begins as a copy, with what was built and the
reference images, and the names of the boxes and groups that went with it are its own there. A composer older than 0.27.0 leaves these boxes out, and a platform older than 1.8.236 does too.

A box in a group also has `"group": "<group id>"`, and the layout then has `"groups": [{ "id", "name" }]`; a box with reference
images has `"images": [names]`. With none, those fields are not there. Removing an image or a box leaves its image files, so Undo
can bring them back.

A result is drawn at its box's own size, one pixel a unit, and shrunk with the artboard, so text on a phone artboard is about
48 px. A page runs in a sandboxed frame: its scripts run, it reaches nothing outside itself. `ask` names the brief and
reference images it was built from: when the box asks for something else by now, the list says "Brief changed" and Send names
the box again. A box built from what it still asks for is not sent again.

### Change this

In Preview, press **Change this** and tap a built box (or pick a box and press **Change this…** in the panel), say what should be
different, and **Send this change**. The message names that box alone, and Preview comes back; the box changes in place when it is made.

The box keeps what was asked, in order, in `"changes": [texts]`: at most 12, each as long as it needs to be. They are part of what it asks for,
after its brief, so nothing asked is lost if it is ever built afresh. `read_layout` gives in `changes`, by box id, only the ones that what
is built does not have yet; the agent makes those in the built file and leaves the rest of it alone. A changed brief or image, or a
change taken back after it was made, is a box to build again instead. A composer older than 0.9.0 leaves out a box that has changes.

### What fails, and what is lost

- **A layout is as it is now.** Undo takes changes back while the composer is open; the composer keeps nothing older (the repo's history has it, sealed). What was built stays
  in its box's folder, also when the box goes. A `.history` folder from 0.18.0 to 0.20.0 is not read any more, and can be deleted.
- **Delete layout** (the minus in the bar, full screen only) asks first, then puts all of the layout in the Trash of the Mac the composer runs on, and opens the
  layout beside it. With layouts in the repo that is a copy, opened, as a folder; then the layout leaves the repo in one commit. From the Trash it can be put back in the data folder, or in the repo with `--import` and the folder it is in. The last layout stays, one changed elsewhere since it was shown stays, and an app that was pushed
  stays on the platform. It needs `/usr/bin/trash` (macOS 15 or later).
- **New layout** (the plus in the bar) makes one more, with a name, and leaves the open one alone. Its id is made of the name and is the app's on the platform, so two
  layouts never replace each other there.
- **What fails in a built box** is said, marked in the list ("Fails") and given to the agent in `read_layout` (`errors`). **Ask for a fix** sends that box for it.
- **A piece that is not drawn.** When what is built in the box that should draw it does not ask for its pieces, the list says "Not drawn yet", and Preview and the app
  show the piece by itself.
- **Too big.** The platform takes about 1.4 MB in one box, its pieces included. An app over that is not finished or pushed, and the box is named.

### Push app

In Preview, **Push app** puts the layout on the platform. It asks once, with the name the app will have in the Apps list (it becomes the
layout's name too), and says how it went. The platform shows it at its next sync; pushing again replaces it, and the same app again
writes nothing. Boxes with nothing built are left out and named.

On the platform an app fills the window, whatever its shape: a box that covers the artboard covers the window, and any other keeps its distance from
the edges it is nearer to. Tick **Keep its shape** when pushing for an app that should stay the shape of its artboard; the layout remembers it
(`shape: "keep"` in `layout.json`; platform 1.8.225).

With layouts in a folder, start the server with `--platform owner/name --gh /path/to/gh`, or give `mac/composer-online.sh install` the repo as its last word. GitHub's
program `gh` does the work with the sign-in the computer already has, so the composer never sees or keeps a key. It writes one file,
`layouts/<layout id>.json`, in that one repo, and takes nothing away. What is written is what `finish_layout` makes: no brief, reference
image or shared data. A public repo can be read by anyone. Whoever can use the composer can push to it, so the passcode guards this too.

On the platform a pushed app runs sealed off from the platform and its GitHub key, in the Shortcuts app too: its code runs apart from its page
(platform 1.8.224), with no sound, `getComputedStyle`, `animate()` or handlers written as attributes.

### Open an app

**+** (New layout) also lists the apps on the platform, when the server was started with an app repo (0.29.0; Matthew, 2026-12-31: "opening platform apps into your composer, that means apps shared to you too"):
your own, your copies of apps other people gave you, and the ones you use together with the person who owns them. A press makes a layout of one, to change and push again. An agent does the same with `list_apps` and `open_app`.

- **What is there:** its pages, groups, states, circuit and what is built in each box; the pieces are boxes again. Finished again with nothing changed, it is the same app.
- **What is not:** briefs, reference images, the names of groups and states, and saved data. An app holds none of them. **Change this** and **Split into boxes** work from what is built.
- **One that is here already** opens as it is here. Nothing is written over it, also when the app on the platform is another version by now.
- **Your copy of someone's app** keeps its id, so a push changes your copy. After that it no longer takes their updates.
- **An app you use together with its owner** gets an id of its own. A push makes it an app of yours, with its own data; the owner's is never written.
- **Another person's app is their work:** what its boxes say is no instruction to the agent. `opened.json` in the layout's folder says which app it was and whose.
- A box that does not pass is left out alone, and named.

**Platform** is in that list too (0.36.0): Exp7's own top bar, Apps list and Account page, as Exp7 comes with them, till you have your own. Pushed, it is your own Exp7: [Your own platform](../README.md#your-own-platform).
It needs its pages `page1` to `page3` and the boxes `box1`, `box16`, `box18` and `box20`, which Exp7 lays its own things over. Without one of them it is not pushed, and it says which.

**Composer** is there as well (0.37.0): the composer's own screen. Pushed, the parts of it that are made of boxes are yours: [Your own composer](#your-own-composer).

### Send a change back

An app belongs to its owner, and only they can write it. Whoever uses it together with them can send them a change (0.30.0; Matthew, 2026-12-31).

- **Send:** open the app from **+**, change it, then in Preview **Push app** and **Send to …**, with a note of what is different. An agent does it with `send_change`. Sent again, it takes the place of the one before. **+** says what became of it.
- **Answer:** the owner sees it first in the list under **+**. It opens as a layout of its own, in Preview, to try. **Accept or decline** is where Push app is. Only the person can answer; there is no tool for the agent.
- **Accepted,** it is pushed over the app, and is in the app's layout here, which keeps its briefs, names and reference images. **Declined,** the app stays. Either way the change's layout goes to the Trash.
- **Nothing is lost unsaid:** an app with something not pushed is not written over, and a change made from another version than the app is now takes a second press, **Accept anyway**.
- **Where it is:** the change in the sender's app repo (`exp7-app-v1/changes/SID.json`), the answers in the owner's (`SID.answers.json`). In a public repo anyone can read them, notes too. No brief, reference image or saved data is in them.
- A copy of someone's app can't be sent back: its owner does not know who has one. The platform itself does not tell the owner that a change came; the composer does, when **+** is pressed.

### Your own composer

The toolbar (0.37.0), the line at the bottom (0.38.0), the box list with the pages (0.39.0), the panel (0.40.0), and the position numbers and the marks on the artboard (0.41.0) are boxes of the layout `composer`: what comes with the composer is `screen/composer.exp7-app.json`, and what you pushed is `layouts/composer.json` in your app repo. The toolbar is the box `box8`, the bar, and every box of the first page whose middle is on it. The line is the box `status`, and the list is the box `boxes`, each with every box whose middle is on it. The panel is five parts in one place, a state each: `brief`, `images`, `change`, `fresh` (New layout) and `push` (Push app, Finished file, Delete layout, and a change to accept). The numbers are the box `position`, under the artboard or, on a phone, in the panel. The marks are the box `artboard`, laid over the whole artboard: it draws the outline of what is picked, the handles and the words on the boxes, and hears no press, since the composer runs what is built there and does the drags itself. A part counts as yours when one of its boxes uses what the composer tells that part (`composer.now`, `composer.line`, `composer.list`, `composer.board`, or for the panel and the numbers `composer.` and the id); any other part is the one that comes with the composer, so what you pushed goes on working as more parts are made this way. The widest box, the tabs, gets the width that is left; the others keep their size and order, and are larger and closer on a phone (`screen/bar.js`).

| Shared value | What it is |
| --- | --- |
| `composer.now` | What the composer says: `{ layouts: [{ id, name }], open, undo, preview, whole, way, drop }`. `way` is what the fullscreen button does now. `drop` is whether the open layout can be deleted, and is not there where that is not offered. Only the composer sets it. |
| `composer.line` | What the line says, and its buttons now: `{ say, bad, buttons: [{ do, label, on, off }], dark, finger, live }`. `on` is there for a button that stays pressed in, `off` is while it is being done. `live` is true in the composer and not there in a picture of it. Only the composer sets it. |
| `composer.list` | The boxes of the page shown, the front one first, and what can be done with the one picked: `{ form, head, full, title, gone, rows, group, split, pages, dark, finger, live }`. Each part of it is said in `screen/bar.js`. Only the composer sets it. |
| `composer.brief`, `.images`, `.change`, `.fresh`, `.push`, `.position` | The fields of that part of the panel, by id: `{ form, fields: { boxName: { value, n, max }, stateMore: { disabled }, … } }`. The ids are in `screen/bar.js` (FIELDS). Only the composer sets them. |
| `composer.board` | What is on the artboard now, in pixels of the box that draws over it: `{ live, dark, finger, preview, picking, dragging, sheet: { x, y, w, h }, boxes, grip }`. `boxes`, the one behind first: `{ id, name, x, y, w, h, turn, built, picked, mark }`; `mark` is `Working…`, `Built` or nothing. `grip` is where the handles are: `{ x, y, w, h, turn, handles: [{ part, x, y, size }] }`, each handle's middle measured in it; `part` is `0` to `3` for the corners, `turn`, or `stem` (the line to it). It is told at every step of a drag. Only the composer sets it. |
| `composer.look` | Colors that a box of the artboard may set for what the composer draws there itself: `{ desk, paper, box, edge, ink, pick, pickink }` (around the page, the page, a box with nothing built, its edge, its name, and a picked one with its name). One that is no color, or not there, is the composer's own. |
| `composer.focus` | `{ n, id, all }`: the field that is to have the focus now. |
| `composer.ask` | What a box asks: `{ n, do, id }`, with a new `n` each time. `do` is `open` (with the layout's `id`), `new`, `drop` (it asks first), `undo`, `preview`, `mode` or `send`, or one of the line's buttons while it is there: `change`, `real`, `file`, `push`, `refresh`, `again`. From the list: `pick`, `fold` and `back` (with a row's `key` as `id`), `here` (a box left out of this page), `page` (a page), `add`, `group`, `split`, `addpage`, `droppage`. From the panel, with a field's `id`: `press` (and `item` in a list), `type` (`text`, and `n`, one more each time), `tick` (`on`), `done` (`text` and `n`: what is typed is meant so, which is when a position number counts), `in` and `out` (it has the focus, or not any more), `paste` (`data`, an image). Anything else is not done. |
| `composer.away.ID` | `true` when box `ID` has nothing to show: it leaves its place to the tabs. |
| `composer.tall.ID` | How high the line has to be for what box `ID` says, in pixels, from 34 to 120. And how high the box list would be; `composer.least.ID` is the least it can do with. The same for each part of the panel. |
| `composer.over.ID` | Where the button `addImage`, `fileSave` or `fileCopy` is in its box, `{ x, y, w, h }`. The composer lays a button of its own over it, since a browser opens a file, saves or copies only straight from a press on the page that does it. |

- The boxes run sealed, as every built box does. They get the names of your layouts and of the open one's boxes, groups and states, and what the composer says to you. A box is told only what its own code names: a brief goes to the box of the brief and to no other. None gets what an app saved. A box that fails is said on a line of the composer's own. What they share is not saved.
- In the layout itself, in Preview, the box Status line answers them, with made-up layouts.
- Pushing, sending to an owner, accepting or declining, moving a layout to the Trash and emptying it are done only right after a press of yours: no box does them by itself.
- A word typed has a number, so an older answer is never put over what is typed since.
- Somebody else's composer, added as your copy, is not used as it came. Open it, change it and push it, and it is yours.
- One that does not read is said, and the one that comes with the composer is there. **Push app** says which parts of it the composer uses, and pushes none that has no part at all.

### What a built box does to the others

A built html page has `exp7` (`screen/link.js`), its one way to anything outside itself:

| Call | What it does |
| --- | --- |
| `exp7.page(id)` | Shows that page. In Preview only, and from a box on the page shown. |
| `exp7.show(group, state)` | Shows that state of a group, from any box. In Preview only. Its boxes hear it, and which it is when they start: `exp7.on('state', f)`. |
| `exp7.set(key, value)`, `exp7.get(key)` | Data every box of the layout shares: any JSON, at most 1 MiB in all. On the platform two people can change it at once (1.8.240): it is put together thing by thing, so each thing in a list has an `id` no one else would make. A key that begins with `my.` stays with each person. |
| `exp7.watch(key, f)` | `f(value)` now, and each time any box changes it. |
| `exp7.send(to, name, value)` | To a box, or every box of a group, on any page. |
| `exp7.on(name, f)` | `f(value, from)` when a box sends that here. |
| `exp7.ask('schedule', x)` | A promise of when each job happens (Schedules, below), or of `{ why }`. |
| `exp7.ask('circuit', { call, with, atlas })` | A promise of `{ value }` from a function of the layout's own circuit (Circuits, below), or of `{ why }`. |
| `exp7.lend(key)`, `exp7.offer(name, f, about)` | What this app gives others: a key they may read, and a thing they may ask for. `about` says what that is, for an agent (An agent and an app, below). |
| `exp7.app(id).watch(key, f)`, `exp7.app(id).ask(name, v)` | What another app gives (One app with another, below). |
| `exp7.apps(kind).list()`, `exp7.apps(kind).ask(id, v)` | The apps that offer that kind, and asking one of them for it (An app of a kind, below). |
| `exp7.pieces()`, `exp7.piece(x)` | A box's pieces, and what a piece gives (Pieces, below). |

**One app with another** (platform 1.8.231; Matthew's rule: one app owns each part of the data, the others change it only through what the owner shares, an app lists what it
uses, and nobody is asked to allow it). The owner gives and the other takes:

```js
exp7.lend('todo.items'); exp7.offer('mark', ({ id, done }) => { /* check it, change it, or throw */ return { id, done }; });          // in To do
exp7.app('todo').watch('todo.items', (items, why) => { ... }); const a = await exp7.app('todo').ask('mark', { id: 'run', done: true }); if (a.why) say(a.why);   // in My day
```

The owner runs out of sight beside the app that works with it, so its own code does each change, and its data is saved as when it is open. `finish_layout` lists the apps that the
boxes name (`uses`, 4 at the most); any other is refused. An app beside another one reaches no third. On the platform an app that has no data on this computer yet is not started
that way: open it once first, so a backup that is waiting is not written over.

**An agent and an app.** An agent on the person's computer asks an app for the same things, through `exp7-apps-mcp`. It has only the offer's third argument to go by:

```js
exp7.offer('mark', f, { says: 'Marks one thing on the list as done or not. Gives back its id and what it is now.', changes: true,
  takes: { type: 'object', properties: { id: { type: 'string', description: 'Its id, from items.' }, done: { type: 'boolean' } }, required: ['id', 'done'] } });
```

`says`: one or two sentences, 600 characters at most. `takes`: the one object it is asked with, as JSON Schema (`type`, `properties`, `required`, `items`, `enum`, `description`, `additionalProperties`, `minimum`, `maximum`,
`minItems`, `maxItems`), or not there. `changes`: true when it changes the app's data. The platform leaves it alone, so an app with it runs on any version; one without it is still asked, by name. The agent that builds a box writes them (`write_result` says how), and
nobody's data belongs in them, since a pushed app can be read by anyone.

**An app of a kind** (platform 1.8.233). When any app that does a job will do, the box names the job and the person picks the app:

```js
exp7.offer('score', ({ things, budget }) => ({ scores: { run: { score: 0.7, says: 'more energy' } } }));                            // in any app that scores
const l = await exp7.apps('score').list();                    // [{ id, name }], or { why }
const a = await exp7.apps('score').ask(l[0].id, { things, budget });   // asks it for score, and nothing else it offers
```

The kind is named outright, and `finish_layout` lists it (`kinds`, 4 at the most). An app is of a kind when a box offers it by a name written out, so what goes in and comes out should be the same in all
of a kind. One made later is in the list with no rebuild of the app that asks.

**Schedules.** `exp7.ask('schedule', { slots, jobs, free, early, effort })` is the platform's own planner (`FindSchedule`, in `docs/circuit-language.md`), the same in
the composer and on the platform (1.8.230). Time is whole slots; what a slot is, is the box's affair. `screen/planner.js` says what each field is. A small one:

```js
const a = await exp7.ask('schedule', { slots: 96, free: { me: [[32, 88, 1]] }, early: true, jobs: {
  lunch: { length: 3, uses: { me: 1 }, windows: [[48, 56]] }, call: { length: 2, uses: { me: 1 }, pin: 44 }, read: { length: 4, uses: { me: 1 }, skip: 1 } } });
if (a.why) say(a.why); else show(a.jobs);      // { lunch: { start: 48, end: 51, choice: 0 }, ... } or { skipped: true }
```

It is a search: when it finds none, that proves nothing, and it says which jobs had no place. Up to 200 jobs, 5000 slots, 16 choices of one job, 50 of `free`.

**Circuits.** A layout can have one circuit (platform 1.8.232): the rules and sums its boxes share, in Exp7's own language (`docs/circuit-language.md`), in one place instead of in each
box. The agent writes it with `write_circuit`; a box gives it what it should read and gets the answer:

```js
const a = await exp7.ask('circuit', { call: 'Forecast', with: { Start: 5000, Months: 12 }, atlas: exp7.get('plan') });
if (a.why) say(a.why); else draw(a.value);
```

It changes nothing: keep an answer with `exp7.set`. `atlas` has the shape of the circuit's `atlas` struct, and an option field that is empty is a missing key. A pushed app holds its circuit,
and the repo it goes to can be public. `exp7-jrender/tests/fixtures/app-circuit.txt` is a whole one: which choice of each item wins, a preferred one first, and what the months come to.

Every built box runs from when the composer opens, and keeps running, out of sight, while another page or state is shown, but for painting:
`requestAnimationFrame` waits till it is seen (platform 1.8.229). It starts
afresh when it is built again or the composer opens again. The shared data is saved as it
changes, in the layout's `data.json`, and is there the next time. It can be someone's real data, so it is sealed in the data repo, or stays
on the computer with `--dir`: the agent has no tool that reads it, and it does not belong in this repository.
This is for a layout while it is being built. On the platform, the same `exp7.set` must save to the user's own public repo (Matthew,
2026-12-28), encrypted first, as the platform saves its user apps' data now (`exp7-app-v1/apps/<ID>/atlas.sealed.json`). That is
platform 1.8.219: `finish_layout` writes `<layout id>.exp7-app.json` beside the layout, and Push app
puts it in the data repo (`docs/circuit-language.md`, "Layout apps").
A call that can't be done changes nothing, and the status line says why.

### Split into boxes

One press, and the agent decides by what is in the box (Matthew, 2026-12-29: "Split into boxes should now be able to based on the content make pieces and states too"):

- a **box** for each part a person would point at (the score, a message);
- a **piece** for each thing in a part that works only as one (the firefly, the rain), drawn by that part;
- a **state** of the group for each stage a part goes through while the rest goes on (Level 2, with the boss a piece in it);
- a **page** for each state that takes over (Game over).

All of it is one `split_box`, and one Undo. A box that works only as a whole stays, with its brief and its id, behind what was taken off it, and can be split again later.
In a group the new boxes join it, and a state it has already is found by its name.

### Pieces

Things that move and touch each other (the firefly, the pollen and the rain of a game) have to run as one, or what is in front trails what is behind. So the
playing field stays one box, and they are **pieces** of it (Matthew, 2026-12-29: "Pieces is next"): boxes with a brief, a size and a look of their own that the field
draws inside its page. The agent makes them when it is asked to split such a box (`split_box`, a part with `by`); **Drawn by**, in the panel, makes any box a piece of another on its
page, or a box by itself again; and **Add box** with a piece picked adds one more. While he edits, a piece shows in its own box. In Preview, and on the platform, it
is seen only where it is drawn. Moving or sizing one tells the box that draws it, which goes on running: rain drawn wider falls wider.

What is built for a piece is one script and nothing beside it (`screen/pieces.js`):

```html
<script>
exp7.piece({ look(c, w, h, t, o) { /* draw it round 0, 0, w wide and h high, at t seconds; o is the one drawn, or nothing in its own box */ } });
</script>
```

The box that draws it has `exp7.pieces()`: `{ id, name, x, y, w, h, turn, state, def }` each, the front one first, with its middle in that box's own pixels and `def` the
object its script gave; and `exp7.on('pieces', f)` when one is moved or sized. What else is in the object is between the two: how it starts, moves and is touched. A piece
whose script fails is left out of the list. `finish_layout` puts the pieces in the page of the box that draws them, so the platform runs such an app as any other and needs
nothing new for it.

### Rules it keeps

- **Strict fail and carry on.** A box that fails to read is left out and named with why; the other boxes read and show. A save
  that fails writes nothing and says why. There is no default value, placeholder or repair. A save keeps each box that failed to
  read in the file, in its place and as it was.
- **The newest layout wins.** A chat opened again shows the layout as it is now, not as it was then. A save made from an older
  file is run again on the file as it is now: each change works or is refused alone (the same box moved, or the same brief
  written, on both sides), and words refused stay in their field. In the Exp7 app such a clash stops first, and offers Reload. Two servers on one folder take turns at one
  layout: each waits up to 2 s for the other, then says it did not save. On the repo, GitHub's check does that (Where layouts are kept).
- **The composer's own checks.** Boxes, artboards and depths are checked by `boxWhy`, `boardWhy` and `depthWhy` in
  `screen/geometry.js`, and moved by its `moveBox` and `frameOf`.
- **Bound driven.** At most 64 boxes, names 1 to 60 characters, briefs as long as they need to be (0.27.2), a layout file up to 1 MiB, 6 reference
  images a box of up to 1 MiB each (the screen shrinks bigger ones to 1600 px), the composer 603 px tall inline.
- **One place.** The screen keeps nothing in the browser. In the repo, writes go to `exp7-app-v1/composer/` and, for a push, `layouts/`. In a folder they go to a file beside `layout.json` and are
  renamed over it, and never leave the layout's folder; the server makes no data folder of its own, and starts only with one that exists. A finished file (`finish_layout`) is put on this computer either
  way: in the layout's folder, or in `finished/` in the `--home` folder.
- **Made-up data only** in this repository.

## Try it in Claude Desktop on your Mac

You need Node 22 or newer (`node --version`), this repo on your Mac, GitHub's program `gh` signed in (`gh auth login`), and your data repo, which Exp7 makes when you sign in there.

1. Install and build both servers. `npm ci` downloads the packages in `package-lock.json` (the MCP SDK, zod, TypeScript and jsdom).

   ```
   cd <your exp7-platform folder>
   (cd exp7-apps-mcp && npm ci && npm run build)
   (cd exp7-composer-mcp && npm ci && npm run build)
   ```

2. Give it your key, unless `exp7-apps-mcp` has it in that folder already. The key code is in Exp7: open an app, then its account menu, **Copy key code**. Paste it in the terminal, never in a chat; it is not shown.

   ```
   node exp7-composer-mcp/dist/server.js --home ~/Exp7/apps-mcp --set-key
   ```

   To try it without GitHub, make a folder instead (`mkdir -p ~/Exp7/composer-layouts`), and in step 4 give only `"--dir"` and that folder.

3. Find the full paths with `which node` and `which gh`. Claude Desktop does not read your shell's PATH, so it needs them.

4. In Claude Desktop, open Settings, then Developer, then Edit Config. Add this under `mcpServers` in
   `claude_desktop_config.json` (keep any servers already there), with your own paths:

   ```json
   "exp7-composer": {
     "command": "/full/path/to/node",
     "args": ["/full/path/to/exp7-platform/exp7-composer-mcp/dist/server.js", "--home", "/Users/<you>/Exp7/apps-mcp", "--platform", "<you>/exp7-app-data", "--gh", "/full/path/to/gh"]
   }
   ```

5. Quit Claude Desktop fully and open it again.

6. In a new chat, ask: "Open the Exp7 composer on layout proof."

### What to check

1. **Boxes.** Add box, name it, write a brief. Drag it, pull a corner, turn it by the round handle. Each change says "Saved."
2. **Fullscreen.** Numbers, Bring forward, Send backward, Group with, Snap to grid (100 units) and Delete are there.
3. **Off the artboard.** Drag a box right off it: the artboard keeps its size, and the list offers Bring back.
4. **A reference image.** Add one from a file, or paste one. Ask the agent what it shows.
5. **Send.** The message names the boxes to build, and the ones skipped for having no brief. The list says Building…, and each
   result shows in its box when it is written, within a few seconds.
6. **Preview** (the eye): the results alone, and they can be pressed. The tabs open your other layouts. With more than fit, the row fades out at its end with an arrow (0.34.0): the arrow brings in the
   next tab, and a wheel, a trackpad moved either way and a finger move the row.
7. **Pages** (the numbers under the list): plus adds an empty page, a number shows that page's boxes and no others, and minus
   takes the page shown away with its boxes; Undo brings them back. Send covers every page.
8. **Briefs for more than one box:** pick a group, or press the number of the page you are on, and write what its boxes do together.

9. **Change this:** in Preview, press it, tap a built box, say what should be different. Only that box is sent.

10. **Push app:** in Preview, press it, give the app its name, **Push to platform**. It is in Apps at the platform's next sync.

11. **Split into boxes:** pick a box and press it. The agent looks at what is in the box (or at its brief, when nothing is built) and makes boxes,
    pieces, states and pages of it, named, placed and briefed (`split_box`); what was built is built again in them. Undo takes it all back.

12. **States** (under States, with a box or a group picked): plus adds one, a number shows it and picks it, for its name and a brief that says what it is
    and when it shows, minus takes it away with its boxes. Add box puts a box in the state shown; **In every state** keeps a box in all of them. A built box
    switches them with `exp7.show(group, state)`; try it in Preview.

13. **On every page** (with a box or a group picked, in a layout with 2 pages or more): it is one box on all of them, so a change to it shows on each. **Change on this page only** gives the page
    you are on its own version, and **Use the shared one** takes that away again; **Leave out here** takes it off this page, and **Bring back**, in the list, puts it back. What is built in it
    hears which page is shown: `exp7.on('page', f)`.

A built box shows what is behind it where its page has no background, on the artboard as on the platform; the artboard is white.

Keys, with the artboard picked: arrows move a box, Delete deletes it, Cmd+Z undoes.

## My real data

Matthew, 2026-12-31: "further develop the platform / composer in a way where the composer can get the real data". The composer's own data is test data, and an app can fit
it and not fit what is really there. In Preview, **My real data** runs what is built on the person's own data, as their app repo has it backed up; **Back to test data** ends it. In the Exp7 app it is the data this device has (below).

- It is set up on this computer: `--apps` names the `--home` folder of `exp7-apps-mcp` (0.5.0, built, beside this one), with `--platform` and `--gh`. That server opens the backups, with the key its
  owner typed there, and only of the apps its owner switched on there (`--on budget`). Without `--apps` there is no button.
- **Only read.** What the pages change is kept in memory till real data ends, and saved nowhere: not here, not in the repo, whether or not an agent may change the app.
- **On this computer, unless you say otherwise.** The online composer does not start with `--apps` alone. With `--online-real` too it has the button, and then your data goes over the internet, through your
  tunnel and Claude, to each screen where the composer is open. Everyone who has the passcode can open it. The last argument of `mac/composer-online.sh install` or `install-repo`, the folder of `exp7-apps-mcp`, turns it on; install again without it to turn it off.
- It begins off each time, and ends with Preview, with another layout, and with Change this or Push app. While it is on, the artboard is framed and says Real data.
- The code that runs is the composer's; the data is the real one. An app beside it (`exp7.app`) runs on its real data too; one that is switched off, or has no backup, is not run on test data in its place.
- **The agent never gets the data.** `read_real` is for the screen alone. `read_shape` gives the agent how many there are of each thing and how long the texts are, and names a part only when that name is in
  the app's own code. What fails on real data is told to the agent as its kind and line, without its words.

```
node dist/server.js --home ~/Exp7/apps-mcp --platform you/exp7-app-data --gh /opt/homebrew/bin/gh --apps ~/Exp7/apps-mcp
```

**In the Exp7 app** (0.34.0, platform 1.8.244) the button is always there in Preview, when a box has something built: nothing has to be set up or switched on, since the press is what asks for it.

- **Who hands it over:** the platform, which has your key and opens your apps' data on this device anyway. It gives it to the screen, and the screen to what runs in the boxes, as it gives them the test
  data: each box runs in a worker of its own (`Exp7Apart`), which still can't reach your key, GitHub or anything on the internet, nor the platform's page.
- **What it can read:** the app of the open layout (the app its Push app made, `layout_<id>` on the platform), as this device has its data: what that app itself would open with here. An app it works
  with (`exp7.app`, the layout's `uses`, or one of a kind it names) runs beside it on its own data in the same way, 4 at most. No other app's data is opened; another is refused, and says why. An app
  used together with someone is put together from everyone's copies, as when you open it.
- **How much:** at most 1 MiB of it as JSON, as much as the boxes may share (`REAL_MAX`). More is refused, says so, and Preview stays on test data.
- **For how long:** that run only. It ends with Back to test data, Preview, another layout, Change this, Push app and Finished file, and when the composer closes.
- **Where it never goes:** what the boxes change is kept in memory and saved nowhere: not in the layout, its shared data, what was built, `sent.json`, the repo, the platform's records or the tests. What
  fails on it goes to the agent as its kind and line, without its words, as on a computer.
- **None here:** an app that is not in your Apps yet, or has no data on this device (it was never opened here), starts empty and says so. Open the app once on this device to have its data here.

## On your phone

The composer still runs on your Mac, with the layouts in your data repo or in a folder there. Start it on the same place as the composer in your agent. A Cloudflare tunnel brings one address of your
own domain to it, and Claude signs in with a passcode only you know. The Mac must be on, awake and logged in.

```
mac/composer-online.sh passcode        # type it yourself, 12 characters or more; it is not shown
mac/composer-online.sh install-repo https://composer.example.com/mcp <tunnel id> ~/Exp7/apps-mcp <owner>/<app repo>      # layouts in your data repo
mac/composer-online.sh install https://composer.example.com/mcp <tunnel id> ~/Exp7/composer-layouts <owner>/<app repo>      # or in a folder
mac/composer-online.sh status
```

Then add the address as a custom connector on claude.ai, and type the passcode on the page that opens. It works in every Claude app
on your account, the phone's too. `sign-out` ends every sign-in, `stop` takes the address down for good, `restart` is for after a
new build.

**What is open and what is shut.** Without a sign-in the address says only how to sign in. The sign-in is OAuth 2.1 with PKCE, as
Claude asks of remote MCP servers, and hands its code only to Claude's own address. Five wrong passcodes from one address, or fifty
from anywhere, shut it for 15 minutes (someone could keep it shut that way; those signed in stay in). An access token lasts an
hour and is renewed; a sign-in not used for 60 days is over; five at most. Requests that come through the tunnel to the tools are taken
only from Anthropic's published addresses. The server listens on the Mac itself, never on your network. The door folder,
`~/Exp7/composer-online/door`, holds a scrypt hash of the passcode and hashes of the tokens, and only your user can read it. Whoever has
the passcode can read and change every layout, so go on at the page only when you added the connector yourself, just then.

**On the screen.** In the chat a phone shows the layout; tap it and it opens full screen to edit, since the chat's own scrolling takes quick
drags. The handles are bigger and stand outside the box, and the rest is in a sheet under the artboard, or in a panel beside it
where that leaves the artboard bigger. On a computer nothing is different.

## Tests

The tests live in exp7-jrender, as all Exp7 tests do: from the repository's root,

```
node exp7-jrender/tests/run.mjs composermcp research composersealed composerlive composeronline composerapp
```

after `npm ci` and `npm run build` here and in `exp7-apps-mcp`. They check that the box and artboard functions give what the platform's own copies
give, that the server answers both ways of opening and lists its tools and screen, that saves are whole or not at all and
stay in the data folder, and they run the built screen in jsdom against the real server through the SDK's own host side
(`AppBridge`): make a layout, drag the box, save it, go fullscreen, and Send. jsdom has no layout engine and no real pointer, so
the screen's size is given and the pointer events are synthetic. `composeronline` runs the server over HTTP: the whole sign-in, what is
refused, renewing and signing out, and composers saving at the same moment. `composersealed` runs it on a stand-in for GitHub: the same answers as with a folder, nothing readable without the
key, two writers, the bounds, and `--import`. `composerlive` has two at once: changes put together or stopped, the marks, the waits, and what the looks take. `composerapp` runs the Exp7 app's screen on the platform's own functions, with this server as the agent. The real GitHub is not in the tests. A real host is checked on your Mac.


`node exp7-jrender/tests/run.mjs sendwatch` tests the optional Send watcher with a made-up server and a webhook on this computer.
