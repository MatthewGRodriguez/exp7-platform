# Install the optional Send watcher on a Mac

Follow [Optional: wake your agent when you press Send](../README.md#optional-wake-your-agent-when-you-press-send) to make the config and secret files first. Do not commit either file.

1. If another Send watcher is already running, stop it before installing this one, so that your agent is not woken twice.
2. Copy `exp7.send-watch.plist.template` from this folder to `~/Library/LaunchAgents/exp7.send-watch.plist` (make the folder with `mkdir -p ~/Library/LaunchAgents` if needed).
3. Replace the placeholders with full paths. LaunchAgent plists do not expand `~`. In XML, write `&` as `&amp;`, `<` as `&lt;` and `>` as `&gt;`.
   - `__NODE__`: the output of `which node`.
   - `__WATCHER__`: `/path/to/repo/exp7-composer-mcp/send-watch/watch.mjs`.
   - `__CONFIG__`: the full path of `~/Exp7/send-watch/config.json`.
   - `__LOG_FOLDER__`: the full path of `~/Exp7/send-watch` (in two places).
4. Run `plutil -lint ~/Library/LaunchAgents/exp7.send-watch.plist`, then start it:

```bash
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/exp7.send-watch.plist
```

Stop it with:

```bash
launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/exp7.send-watch.plist
```

To change the config, stop the watcher, make the change, and start it again. For an uninstall, stop it and remove the installed plist. Keep `state.json` beside the config if you want to remember which sends were already reported.

Look at `watch.log` beside the config for normal messages and errors. It is moved to `watch.log.1` when it grows past 1 MiB. `launchd.log` holds startup errors, such as a missing config or a secret file with the wrong permissions. `caffeinate -s` prevents idle sleep only while the Mac is connected to power; the watcher still cannot run while the Mac is asleep.

Overrides: each option `--config`, `--url`, `--server`, `--home`, `--platform`, `--gh`, `--node` and `--secret-file` has a matching environment variable, such as `EXP7_SEND_WATCH_URL`. Command-line options take precedence over environment variables, and those take precedence over the config file. `secretFile` in the config can also name another secret file. Always give the path to the secret, never the secret itself. The webhook must use HTTPS; HTTP is allowed only for a receiver on the same computer.
