# This machine

Facts about the host this repo runs on, each of which has cost a discovery round, a wrong diagnosis, or
a user-visible bug. Read this before concluding that the code is broken.

## There is no audio output

`wpctl status` cannot reach PipeWire, `pactl` is not installed, and `aplay -l` lists exactly one device:
`HDMI 0`. A browser on this machine will decode an mp3 and report it playing, with `volume: 1`, and
nothing will be audible.

So **"I hear nothing" is never proof of a code defect here.** To judge audio, assert the wiring:
`HTMLMediaElement.prototype.play` was called with the right file, the element's `duration` is sane, and
`play()` did not reject. Anything about pronunciation or audibility needs a device with speakers.

`expo-av`'s web `status.isPlaying` is computed from `currentTime > 0`, so a successful play reports
`isPlaying: false` at the moment it resolves. Judge a play by `isLoaded` and by whether `play()`
rejected, never by `isPlaying`.

## Downloads are blocked, the browser is not

`curl` and `wget` are blocked. Binary files come through the local agent Chrome:

```bash
chrome-agent start                     # invisible Chrome on port 9222
```

then the `chrome-devtools` MCP: navigate the page, `list_network_requests` with **no** `resourceTypes`
filter (it returns nothing), and `get_network_request` with `responseFilePath`. The body lands as
`<name>.network-response` and needs renaming. A CDN can serve **WebP under a `.jpg` URL**, and a 4xx
returns HTML, so always sniff magic bytes before believing an extension. `scripts/checkGamePhotos.js`
does that for the photos.

## Speech rendering

Kokoro, already installed:

```bash
~/.local/share/kokoro/venv/bin/python     # kokoro 0.9.4
~/.cache/huggingface/hub/models--hexgrad--Kokoro-82M   # model; voice af_heart
ffmpeg -codec:a libmp3lame -b:a 48k -ar 24000          # encode step
```

The render script is throwaway; the mp3s are committed. Listen to them on a device with speakers.

## The Expo dev server

It dies eventually, especially after a large asset rebuild.

Never `pkill -f "expo start"`: the pattern matches the shell running your own command, so it terminates
your command instead (exit 143). Check the port and start it detached:

```bash
(exec 3<>/dev/tcp/127.0.0.1/8081) 2>/dev/null && echo "port busy" || echo "port free"
cd /path/to/repo && setsid nohup npx expo start --web > /tmp/quizzy-expo.log 2>&1 < /dev/null &
```

## Git hooks

The repo carries its own hooks in `.githooks/`. Turn them on per clone with one line:

```bash
git config core.hooksPath .githooks
```

`pre-commit` refuses a commit while a new source file under `app`, `components`, `hooks`, `services`,
`e2e` or `scripts` is untracked, naming it, and then runs `npm run check` for any commit that stages
source at all. Both guards come from failures that shipped: a slice committed its module and left its
test on disk, and the gate did not notice. Bypass with `SKIP_GATE=1` or `git commit --no-verify` when
you mean it.

## Browser tests

`playwright.config.ts` starts Expo itself, so a run works without a server already up, but the first run
of the day pays for the cold bundle. Run `--workers=1`: `e2e/games.spec.ts` configures itself serial and
was measured failing under its own documented command with parallel workers.

Stub `window.speechSynthesis` in an init script, never delete it: `components/useReadAloud.ts` guards on
`'speechSynthesis' in window` and its `else` branch calls expo-speech's `Speech.stop()`, which throws on
web. The i18n sweep deletes it on purpose; anything else stubs it.
