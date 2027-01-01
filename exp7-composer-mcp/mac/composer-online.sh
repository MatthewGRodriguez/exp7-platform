#!/bin/bash
# composer-online.sh: the online composer on a Mac. It starts when you log in and comes back by itself; so does its tunnel.
#   passcode                                 asks for the passcode, unseen, and ends every sign-in
#   install-repo <https address> <tunnel> <key folder> <app repo> [apps folder]
#                                            starts both now and at each login, with the layouts in your app repo (owner/name), sealed.
#                                            <tunnel>: the id cloudflared gave it. <key folder>: the folder of exp7-apps-mcp with your
#                                            key. Push app puts apps in that repo too, with this Mac's gh sign-in. [apps folder]: that
#                                            folder again; Preview then has My real data here, which goes over the internet to your screen
#   install <https address> <tunnel> <layouts folder> [app repo [apps folder]]
#                                            the same, with the layouts in a folder on this Mac and nowhere else
#   status                                   what runs, and whether the address answers
#   restart                                  after npm run build
#   sign-out                                 ends every sign-in; the address stays up
#   stop                                     takes both down, and keeps them down at the next login
# Everything it makes is in ~/Exp7/composer-online (EXP7_ONLINE) and two files in ~/Library/LaunchAgents.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
HOME_DIR="${EXP7_ONLINE:-$HOME/Exp7/composer-online}"; DOOR="$HOME_DIR/door"; AGENTS="$HOME/Library/LaunchAgents"; PORT="${EXP7_ONLINE_PORT:-47931}"
SERVER_JOB=observer.exorthotertelos.composer; TUNNEL_JOB=observer.exorthotertelos.composer-tunnel; ME="gui/$(id -u)"
die() { echo "composer-online: $*" >&2; exit 1; }
need() { command -v "$1" || die "$1 is not installed"; }

plist() { # plist <job> <log> <program and arguments...>
  local job="$1" log="$2" a; shift 2
  { printf '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict>\n<key>Label</key><string>%s</string>\n<key>ProgramArguments</key><array>\n' "$job"
    for a in "$@"; do case "$a" in *[\<\>\&]*) die "a path can't have < > or & in it: $a";; esac; printf '<string>%s</string>\n' "$a"; done
    printf '</array>\n<key>RunAtLoad</key><true/>\n<key>KeepAlive</key><true/>\n<key>ThrottleInterval</key><integer>10</integer>\n<key>ProcessType</key><string>Background</string>\n<key>StandardOutPath</key><string>%s</string>\n<key>StandardErrorPath</key><string>%s</string>\n</dict></plist>\n' "$log" "$log"
  } > "$AGENTS/$job.plist.new"
  mv "$AGENTS/$job.plist.new" "$AGENTS/$job.plist"
}
down() { local j; for j in "$TUNNEL_JOB" "$SERVER_JOB"; do launchctl bootout "$ME/$j" 2>/dev/null || true; done; }
up() { # launchd may still be ending the one before
  local i; for i in 1 2 3 4 5 6 7 8 9 10; do launchctl bootstrap "$ME" "$AGENTS/$1.plist" 2>/dev/null && return 0; sleep 1; done; die "$1 did not start: see $HOME_DIR"
}

case "${1:-}" in
  passcode) NODE="$(need node)"; mkdir -p "$HOME_DIR"; exec "$NODE" "$HERE/dist/server.js" --door "$DOOR" --set-passcode ;;
  sign-out) NODE="$(need node)"; exec "$NODE" "$HERE/dist/server.js" --door "$DOOR" --sign-out ;;
  install|install-repo)
    if [ "$1" = install ]; then [ $# -ge 4 ] && [ $# -le 6 ] || die "install <https address> <tunnel> <layouts folder> [app repo [apps folder]]"; PLACE=--dir
    else [ $# -ge 5 ] && [ $# -le 6 ] || die "install-repo <https address> <tunnel> <key folder> <app repo> [apps folder]"; PLACE=--home; [ -f "$4/key.json" ] || die "there is no key in $4: node $HERE/dist/server.js --home $4 --set-key"; fi
    PUSH=(); if [ $# -ge 5 ]; then [[ "$5" =~ ^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$ ]] || die "the app repo is owner/name"; GH="$(need gh)"; "$GH" auth status >/dev/null 2>&1 || die "sign in to GitHub first: gh auth login"; PUSH=(--platform "$5" --gh "$GH"); fi
    if [ $# -eq 6 ]; then [ -d "$6" ] || die "$6 is not a folder"; PUSH+=(--apps "$(cd "$6" && pwd)" --online-real); fi
    ADDRESS="$2"; TUNNEL="$3"; LAYOUTS="$4"; NODE="$(need node)"; CF="$(need cloudflared)"
    [[ "$ADDRESS" =~ ^https://([a-z0-9.-]+)/[a-z0-9/-]+$ ]] || die "the address is like https://composer.example.com/mcp"; HOST="${BASH_REMATCH[1]}"
    [[ "$TUNNEL" =~ ^[0-9a-f-]{36}$ ]] || die "the tunnel is its id, 36 characters"
    KEY="$HOME/.cloudflared/$TUNNEL.json"; [ -f "$KEY" ] || die "$KEY is not there"
    [ -d "$LAYOUTS" ] || die "$LAYOUTS is not a folder"; LAYOUTS="$(cd "$LAYOUTS" && pwd)"
    [ -f "$HERE/dist/server.js" ] || die "build it first: npm run build"
    [ -f "$DOOR/passcode.json" ] || die "set the passcode first: $0 passcode"
    mkdir -p "$HOME_DIR" "$AGENTS"
    # http2 (TCP), not the default QUIC (UDP): on Matthew's network QUIC lost every request over about 1 KB on its way in, 2026-12-29
    printf 'protocol: http2\ntunnel: %s\ncredentials-file: "%s"\nno-autoupdate: true\ningress:\n  - hostname: %s\n    service: http://127.0.0.1:%s\n  - service: http_status:404\n' "$TUNNEL" "$KEY" "$HOST" "$PORT" > "$HOME_DIR/tunnel.yml"
    printf '%s\n' "$ADDRESS" > "$HOME_DIR/address"
    down
    # caffeinate -s: while it is plugged in, the Mac does not sleep as long as the composer runs
    plist "$SERVER_JOB" "$HOME_DIR/composer.log" /usr/bin/caffeinate -s "$NODE" "$HERE/dist/server.js" "$PLACE" "$LAYOUTS" --online "$ADDRESS" --port "$PORT" --door "$DOOR" ${PUSH[@]+"${PUSH[@]}"}
    plist "$TUNNEL_JOB" "$HOME_DIR/tunnel.log" "$CF" tunnel --config "$HOME_DIR/tunnel.yml" run
    up "$SERVER_JOB"; up "$TUNNEL_JOB"; sleep 4; exec "$0" status ;;
  restart) launchctl kickstart -k "$ME/$SERVER_JOB"; sleep 2; exec "$0" status ;;
  stop) down; rm -f "$AGENTS/$SERVER_JOB.plist" "$AGENTS/$TUNNEL_JOB.plist"; echo "Stopped. The address answers nothing, and nothing starts at login." ;;
  status)
    for j in "$SERVER_JOB" "$TUNNEL_JOB"; do if launchctl print "$ME/$j" 2>/dev/null | grep -q "state = running"; then echo "$j: running"; else echo "$j: not running"; fi; done
    [ -f "$HOME_DIR/address" ] || exit 0
    A="$(cat "$HOME_DIR/address")"; CODE="$(curl -s -o /dev/null -m 10 -w '%{http_code}' "$A" || true)"
    # this Mac is not one of Anthropic's addresses, so its own request is refused: that is the answer of a composer that is up
    case "$CODE" in 403|401) echo "$A: up, and shut to all but Claude";; *) echo "$A: NOT answering as it should (it said $CODE): see $HOME_DIR/composer.log and tunnel.log";; esac ;;
  *) sed -n '2,15p' "$0"; exit 1 ;;
esac
