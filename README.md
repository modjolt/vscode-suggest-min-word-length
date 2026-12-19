# VS Code, with suggestions only after a few typed characters

<!-- modjolt:generated start -->
<img src="images/modjolt-mark.png" alt="ModJolt" width="160">

**Official [ModJolt](https://github.com/modjolt/modjolt) mod.** ModJolt: you describe the feature you want in an app, Claude Code builds it, and ModJolt keeps it working when the app updates. Not endorsed by Microsoft or the VS Code project.

![VS Code with words.txt on the left and the workspace settings.json on the right, which sets editor.suggest.minWordLength to 3. On a new line of words.txt alp has been typed and the suggestion list shows alpaca, alphabet and alpine](images/suggest-min-word-length.png)

In [VS Code](https://github.com/microsoft/vscode) **1.151.0** suggestions pop up from the first character you type. One setting makes them wait until the word is long enough:

```json
"editor.suggest.minWordLength": 3
```

[68 people asked for this](https://github.com/microsoft/vscode/issues/204535), in a request open since February 2024 (counted on 2026-12-20).

**Get it.** Code - OSS 1.151.0 with this mod, next to your VS Code (your settings and extensions are not touched). On Linux x64:

```bash
curl -fsSL https://github.com/modjolt/vscode-suggest-min-word-length/releases/download/v1/code-oss-suggest-min-word-length-linux-x64.tar.gz | tar xz && ./VSCode-linux-x64/code-oss
```

[All downloads](https://github.com/modjolt/vscode-suggest-min-word-length/releases/latest): Linux x64, macOS (Intel; on Apple silicon it runs through Rosetta 2) and Windows x64. It is Code - OSS, not Microsoft's build: no Microsoft branding, telemetry or extension marketplace.

**Asked for in** [vscode #204535](https://github.com/microsoft/vscode/issues/204535).

## Install

**Runs on macOS.** Its checks need a browser, so they do not run on a Mac: ModJolt adds the mod and marks it NOT CHECKED ON THIS MAC. Not tried on Linux yet.

**1.** Once, in Claude Code:

```text
/plugin install modjolt --marketplace modjolt/modjolt
```

**2.** Paste:

```text
Give me microsoft/vscode with this exact mod: https://github.com/modjolt/vscode-suggest-min-word-length/tree/a08bb076d0945d90bbd6dc948e5fc1ba9384ae86/suggest-min-word-length and nothing else. Use ModJolt from its Claude Code plugin; if ModJolt is not installed, stop and ask me to run /plugin install modjolt --marketplace modjolt/modjolt first. Use a fresh copy of the VS Code version the mod names. VS Code needs Node.js 24.22.3 and pnpm (corepack enable) on PATH before the install. After the install and before the import, run pnpm run build-fast once in that copy: it builds plain VS Code with VS Code's own command, outside ModJolt's isolation, and without it the import fails, because a first build writes files the isolation refuses. Then set the build command with modjolt config build 'mkdir -p .build/bin && corepack enable --install-directory .build/bin pnpm && PATH="$PWD/.build/bin:$PATH" node build/next/build-fast.ts'. Ask me to approve in a terminal where node -v prints v24.22.3. If the approval says the build folder could not be brought up to date, run pnpm run build-fast once more, with that Node.js, before the import. Show me what the mod changes and stop for my own approval before any third-party code runs. Then open the working app.
```

Nothing from the mod runs until you approve it in your own terminal. The link is pinned to commit `a08bb076d0945d90bbd6dc948e5fc1ba9384ae86`.

## What it does and does not do

**The setting.** `editor.suggest.minWordLength` is the number of characters of the word you are typing before suggestions show up on their own. With `3`, typing `a` and `al` shows nothing, and `alp` shows the list. `0`, the default, keeps VS Code's behaviour. It can be set per language or per workspace like other editor settings, and it takes effect at once, also in files that are already open.

**`Ctrl+Space` still works.** Asking for suggestions shows them at once, whatever the length.

**What it changes.** Only suggestions that show up as you type (`editor.quickSuggestions`). Suggestions opened by a trigger character such as `.`, and inline (ghost text) suggestions, are a different path and are not changed; the checks do not test them.

**Limits.** It is a change to the source, so it works in a VS Code you build yourself (Code - OSS), not in the one downloaded from Microsoft. Code - OSS does not come set up for Microsoft's extension marketplace.

**Without ModJolt.** It is an ordinary patch. With Node.js 24.22.3 and pnpm:

```bash
git clone --depth 1 -b 1.151.0 https://github.com/microsoft/vscode.git vscode-suggest-app
cd vscode-suggest-app
curl -fsSL https://raw.githubusercontent.com/modjolt/vscode-suggest-min-word-length/main/suggest-min-word-length/patch.diff | git apply
pnpm install --frozen-lockfile
pnpm run build-fast
./scripts/code.sh
```

**Until now** xaxazak shared a diff for it in the request, made for an older VS Code, as a starting point; this mod takes the same approach (a sub-setting of `editor.suggest`, checked where VS Code decides to show suggestions as you type) and adds checks and builds.

**Tests.** The checks start VS Code's own server, open a text file with the words alpine, alpaca and alphabet in Chrome, type on a new line with real key events and look for the suggestion list. Without the setting, `a` shows it (a guard). With `3`, `a` and `al` show nothing and `alp` shows the three words. With `3`, `a` shows nothing and `Ctrl+Space` shows them. Changed from `0` to `3` while the file is open, `a` no longer shows them and `alp` does. VS Code's type check and its linter (oxlint) pass, and the fifteen other VS Code mods' checks still pass with this one.

**Create.** Ask Claude to extend this mod and keep these checks. That stays on your machine until you share it.

**Share.** A mod you publish is a community mod under your name. It is not an official ModJolt mod.

## Checks and the tested code

| | Application runtime | Check record |
|---|---|---|
| macOS | Native. Installed, built and the feature tried on a Mac, 2026-12-19, with ModJolt 0.4.0-rc.6. | Its checks need a browser and do not run on a Mac when you add the mod. They passed on the maintainers' Mac when the mod was saved, 2026-12-19. Code: VS Code 1.151.0, mod tree `a08bb076d0945d90bbd6dc948e5fc1ba9384ae86`. Evidence: `suggest-min-word-length/images/suggest-min-word-length.png` in that tree. Checks: `min`, `manual`, `live` and `stock`. |
| Linux | The app can run on Linux. | Not recorded. |

Checked with Node.js 24. Node.js 24.22.3 and pnpm. VS Code is large: about 5 GB on disk, and about 5 minutes to install and build on the Mac it was tested on. The download at the top needs neither Node.js nor ModJolt.

## Licence

Independent mod, not endorsed by Microsoft or the VS Code project; the code change follows VS Code's MIT licence ([UPSTREAM-LICENSE](suggest-min-word-length/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

Made with [ModJolt](https://github.com/modjolt/modjolt). Make the feature. Keep the change. Share the feature, not the fork.
<!-- modjolt:generated end -->
