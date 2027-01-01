# Install the optional Send watcher on a Mac

Follow [Optional: wake your agent when you press Send](../README.md#optional-wake-your-agent-when-you-press-send) to make the config and secret files first. Do not commit either file.

1. If another Send watcher is installed, stop it and move its plist out of `~/Library/LaunchAgents` first, as [Switching from another watcher](#switching-from-another-watcher) describes.
2. Copy `exp7.send-watch.plist.template` from this folder to `~/Library/LaunchAgents/exp7.send-watch.plist` (make the folder with `mkdir -p ~/Library/LaunchAgents` if needed).
3. Replace the placeholders with full paths. LaunchAgent plists do not expand `~`. In XML, write `&` as `&amp;`, `<` as `&lt;` and `>` as `&gt;`.
   - `__NODE__`: the output of `which node`.
   - `__WATCHER__`: `/path/to/repo/exp7-composer-mcp/send-watch/watch.mjs`.
   - `__CONFIG__`: the full path of `~/Exp7/send-watch/config.json`.
   - `__LOG_FOLDER__`: the full path of `~/Exp7/send-watch` (in two places).
   `echo "$HOME/Exp7/send-watch"` prints the full path of the settings folder.
4. Run `plutil -lint ~/Library/LaunchAgents/exp7.send-watch.plist`, then start it:

```bash
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/exp7.send-watch.plist
```

## Check that the install works

1. Check that the background job is running:

```bash
launchctl print gui/$(id -u)/exp7.send-watch
```

Look for `state = running`.

2. Read the last-check file, wait about 10 seconds, and read it again:

```bash
cat ~/Exp7/send-watch/last-poll
sleep 10
cat ~/Exp7/send-watch/last-poll
```

Its time and `checks` count should change about every 5 seconds. On a very first start, the file appears after the second successful check.

3. Send one signed empty test to check the webhook and secret. It wakes the receiver with `{"sent":[]}`, which the receiver should ignore. It does not change what the watcher remembers. Run this in Terminal:

```bash
node --input-type=module <<'JS'
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const dir = path.join(os.homedir(), 'Exp7', 'send-watch');
const config = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'));
const secret = fs.readFileSync(config.secretFile ?? path.join(dir, 'secret'), 'utf8').trim();
const body = JSON.stringify({ sent: [] });
const t = Math.floor(Date.now() / 1000);
const v1 = crypto.createHmac('sha256', secret).update(t + '.' + body).digest('hex');
const response = await fetch(config.url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-Exp7-Signature': 't=' + t + ',v1=' + v1 },
  body,
  signal: AbortSignal.timeout(20000)
});
console.log('Webhook answered', response.status);
if (!response.ok) process.exitCode = 1;
JS
```

The command reads the secret from its file without printing it. The webhook should answer with a 2xx status. If you set the URL or secret through command-line or environment overrides, change the command to use those same settings.

4. Press **Send** on a layout in the Composer. The agent should wake on its own, and `watch.log` should say that the webhook answered with a 2xx status.

## Switching from another watcher

Do this before starting this watcher. Replace `old-watcher` with the name of the old plist's file.

```bash
launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/old-watcher.plist
mkdir -p ~/Exp7/send-watch/previous
mv ~/Library/LaunchAgents/old-watcher.plist ~/Exp7/send-watch/previous/old-watcher.plist
```

Moving the plist is required as well as stopping it. `launchctl bootout` stops the watcher now, but a plist left in `~/Library/LaunchAgents` starts again when you log in, and your agent could be woken twice. If the old watcher was already stopped, `bootout` may say it cannot find the service; still move the plist. If the old watcher ran directly in a terminal instead, stop it there.

The earlier Exp7 Send watcher's `state.json` is compatible, so keep it. Leave `~/Exp7/send-watch/state.json` where it is. If the old watcher kept this file in another folder, copy it to `~/Exp7/send-watch/state.json` before starting the new watcher, and keep the old copy for rolling back. Back up your old config before changing it, and reuse the same webhook and secret.

Only then install and start this watcher with the steps above.

### Roll back

Stop this watcher and move its plist away, then restore and start the old one:

```bash
launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/exp7.send-watch.plist
mv ~/Library/LaunchAgents/exp7.send-watch.plist ~/Exp7/send-watch/previous/exp7.send-watch.plist.saved
mv ~/Exp7/send-watch/previous/old-watcher.plist ~/Library/LaunchAgents/old-watcher.plist
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/old-watcher.plist
```

Keep the current `state.json` so that sends already reported are not reported again.

## Stop or change the watcher

Stop it with:

```bash
launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/exp7.send-watch.plist
```

To change the config, stop the watcher, make the change, and start it again. For an uninstall, stop it and remove the installed plist. Keep `state.json` beside the config if you want to remember which sends were already reported.

## Logs and overrides

Look at `watch.log` beside the config for normal messages and errors. It records successful polling once when the watcher starts checking and then on the first successful check after each 10 minutes, along with new sends and errors. `last-poll` is updated on every successful check, about every 5 seconds, so use that file to see whether the watcher is still checking. If checks fail, `last-poll` stops changing and `watch.log` says why; after repeated failures the watcher waits 30 seconds between checks.

`watch.log` is moved to `watch.log.1` when it grows past 1 MiB. `launchd.log` holds startup errors, such as a missing config or a secret file with the wrong permissions. `caffeinate -s` prevents idle sleep only while the Mac is connected to power; the watcher still cannot run while the Mac is asleep.

Overrides: each option `--config`, `--url`, `--server`, `--home`, `--platform`, `--gh`, `--node` and `--secret-file` has a matching environment variable, such as `EXP7_SEND_WATCH_URL`. Command-line options take precedence over environment variables, and those take precedence over the config file. `secretFile` in the config can also name another secret file. Always give the path to the secret, never the secret itself. The webhook must use HTTPS; HTTP is allowed only for a receiver on the same computer.
