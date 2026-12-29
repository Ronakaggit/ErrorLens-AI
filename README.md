# ErrorLens AI

Paste a terminal error to find the relevant line and get a short investigation checklist. Try the Electron sample to see why a missing local executable can stop an app before its code starts.

[Open the live demo](https://ronakaggit.github.io/ErrorLens-AI/) | [Download the source](https://github.com/Ronakaggit/ErrorLens-AI/archive/refs/heads/main.zip) | [Code signing policy](#code-signing-policy) | [Privacy notice](PRIVACY.md)

## Try a sample without sharing your files

[Open the demo](https://ronakaggit.github.io/ErrorLens-AI/). Select **Port**. The sample contains `EADDRINUSE` and should show **Port already in use**. This is sample text. It does not check port 3000 on your computer.

If the result differs, [report a bug](https://github.com/Ronakaggit/ErrorLens-AI/issues/new?template=bug_report.md) with a fictional example. Keep real logs, credentials and private paths out of public issues. For security concerns, follow [SECURITY.md](SECURITY.md).

## Start

The online demo uses the built-in rules. For the offline version, extract the ZIP and open **index.html** in a modern browser. Choose a sample or paste up to 24,000 characters and click **Analyze error**. Save report exports the built-in findings and line numbers without the raw log.

For optional AI explanations, start Ollama with a local text model installed, then run `node server.js` using Node.js 22+ and open [the local app](http://127.0.0.1:4317). On Windows, **Start AI.cmd** does this for you. Choose a model and click **Explain with AI**. Stop the server with Ctrl+C.

## Privacy and limits

- 102 built-in patterns cover Electron startup, Python and Node imports, port conflicts, npm resolution, access errors, missing paths, connection refusals, syntax and type errors, Git directories, TS2322, heap limits, watchers, npm scripts and Python indentation.
- Rules are heuristics. Repeated matches of the same type show the first line. Inspect the original trace before acting.
- The AI endpoint receives the first rule ID and the chosen model name. Ollama receives generic rule text, never your pasted log. AI cannot inspect your workspace or infer exact versions. No automatic fixes.
- Requires a local Ollama model supporting the generation options used by this app. Cloud-tagged models are excluded. Use on a trusted personal device. Remove private details before pasting.
- Static hosting only supports built-in rules. Do not expose the Node server to the network.

## Development

Run `node --test test.js`. The server tests use a mock model. For a manual check load the Electron example, verify line 3 and try a local explanation. MIT licensed.

## Local CLI preview (Node.js 22+)

From this folder run these examples with Node on PATH. Optionally run `npm link --ignore-scripts` to add the errorlens command for use from any trusted project folder. Try `errorlens run -- npm test`. Remove the link with `npm unlink -g errorlens-ai`.

    node cli.js run -- node -e "console.error('EADDRINUSE');process.exit(1)"
    node cli.js --json run -- node -e "console.error('EADDRINUSE')"
    node cli.js scan < build.log

The last example uses Bash or cmd.exe. In PowerShell use Get-Content build.log | node cli.js scan.

Only run trusted executables. They have your normal permissions. No shell expansion or background monitoring. Windows npm and npm.cmd use the npm CLI bundled beside node.exe. Other batch wrappers are unsupported. npm scripts can run arbitrary project code. Default mode echoes output including potentially private details. JSON mode disables child stdin and omits raw output. Scan only receives piped input. Both modes check the first 24,000 characters per line and retain the first match per rule, with separate stdout and stderr line numbers. Matches may include harmless text. Run mode returns the child exit code (127 on launch failure, 1 on signal). No automatic repairs.

## 2.0 preview builds

Use Node 22+ for the CLI. The offline UI needs only a modern browser. Run the tests with node --test test.js. Build using Python 3.11+ with python build.py. No package download is needed.

- dist/ErrorLens-portable.zip contains the offline UI and Node CLI for Windows, Linux and macOS. Extract before opening index.html. This is a portable bundle, not a native Linux or Mac installer.
- dist/ErrorLens-Setup.exe is an unsigned Windows preview built with the .NET Framework x64 compiler. It installs into a fresh per-user folder without changing startup or PATH. Remove that folder to uninstall. Do not disable security warnings. If your browser or Windows blocks a download, leave it blocked. Use the [browser demo](https://ronakaggit.github.io/ErrorLens-AI/) with sample data instead.
- dist/ErrorLens.vsix installs via VS Code's Extensions menu, Install from VSIX. Select up to 24,000 characters in a text document and run ErrorLens AI: Analyze Selected Log. Terminal monitoring is off. The extension reads only the selection.
- dist/SHA256SUMS.txt contains checksums for local integrity checks. Hashes are not publisher signatures.

### Optional Codex integration

Use the separate diagnostic workspace below. No global skills are needed. Keep raw logs outside the workspace. Review findings before sharing them.

### Narrow repair option

In a trusted private folder with no other writers, run errorlens repair-bom to remove a leading UTF-8 byte order mark from an otherwise valid package.json object. Type REPAIR to confirm. The command refuses links, noninteractive confirmation, changed inputs and existing backups. Restore manually by comparing package.json.errorlens.bak to the edited file before replacing it. Keep backups and temporary files out of Git. Other diagnoses are advisory only.

## Standalone Windows preview

Run ErrorLens-Windows.exe directly on Windows 11 with .NET Framework 4.8. No browser, server, Node runtime or model is needed. Drop a local UTF-8 .log or .txt file, or paste a log and press Ctrl+Enter. Copy findings excludes raw input. Builds are in dist/checked. Save to a new .txt file on a local fixed drive. Existing files are never replaced. The saved report excludes the original log. This app only analyzes text provided by you. The terminal wrapper remains a separate Node tool.

The optional ErrorLens-Windows-Setup.exe extracts the same app and license under %LOCALAPPDATA%\ErrorLens-Native-2.0.0-rc.1. Open ErrorLens-Windows.exe there. Remove that folder to uninstall. Neither build is signed. Do not bypass security warnings. Verify Windows-SHA256.txt against a trusted copy.

Build from a trusted checkout with Node 22+, Python 3.11+ and the Windows .NET Framework x64 compiler using python build_windows.py. This checks both executables, including sample matches for every rule.
The native analyzer checks 15 combinations of events in groups of up to 100 non-telemetry lines, separated by --- TRACE name --- markers. These checks depend on recognizable log formats. Build output now goes to dist/checked. Run test_context.ps1 after building.

## Separate diagnostic workspace for Codex

Run this in a trusted private folder outside the project. Use Node 22 or 24. Try a synthetic example first.

    echo TypeError: example | node agent-kit.js Review

For a real UTF-8 log, use Command Prompt or a POSIX shell with input redirection.

    node agent-kit.js Review < build.log

Open the printed Review-xxxxxx folder alone in your preferred client. Review findings.json first. In Codex, open /skills and select errorlens. If the client does not discover project commands, read findings.json directly. Client discovery and hosted responses are experimental. Hosted clients can send context to their providers and use credits. A separate folder is not a sandbox.

The generator works offline without global installs. It accepts up to 1 MiB and 20,000 lines, checks the first 24,000 characters of each line, and records the first match per rule. Only line numbers, predefined titles, suggested checks and a truncation count are exported. No raw log lines are copied. Keep the generated directory private and outside source control. Remove it when finished.

## Code signing policy

Read the [privacy notice](PRIVACY.md) before sharing logs or using optional integrations.

Current Windows builds are unsigned. SignPath Foundation has not approved or signed these builds. Chrome blocked the workflow ZIP for commit 737ec9f. Leave it blocked. Windows artifact uploads are paused pending investigation.

The Windows build requires Microsoft Defender Antivirus. It scans the app and installer before running their self-tests and verifies their hashes again afterward. If the scanner is unavailable or fails, stop the build. A successful local scan cannot clear a warning on a separate download.

The repository maintainer [Ronakaggit](https://github.com/Ronakaggit) manages commits, reviews contributions and is responsible for release approval. Before distributing a Windows build, review the source commit and workflow changes, check the Windows tests and compare both executables with the checksums from that run. Link this policy from release notes and identify the exact source commit and signing status.

Compare the SHA-256 hash of each download with the published checksum using PowerShell Get-FileHash. A match checks file integrity only. Stop if hashes differ and follow [the reporting instructions](SECURITY.md).

No signing credentials are used by the Windows build workflow. If signing is introduced, require separate maintainer approval and publish the signer and updated hashes for the signed files.
