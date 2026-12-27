# ErrorLens-AI privacy notice

## What happens on your device

ErrorLens applies built-in rules to terminal text you supply. Remove secrets and personal details before pasting. The browser report contains findings and line numbers. Even a report without raw text can reveal technology choices and failures.

The built-in rules work offline. With the optional local server, the browser can request a model list and send a rule ID and model name to 127.0.0.1:4317. That server contacts Ollama on 127.0.0.1:11434 with predefined guidance for explanations. Keep both services local. Check your model provider settings independently. Stop the server when finished. Close the tab and remove unwanted downloaded reports.

## Optional Windows and Codex preview (v2.0.0-preview.3)

The standalone Windows app reads pasted text or a selected log. Saved reports and copied results can contain details derived from the input. Save to a new local text file. Clear clipboard history if appropriate. The CLI run mode launches the command you specify. That command can expose output or use the network independently. The optional BOM repair leaves a backup of package.json.

The optional agent kit writes a findings.json report and a Codex skill to a new folder. The report contains line numbers, predefined rule titles, suggested checks and a truncation count. Review the folder before opening it in Codex. Keep raw logs outside it. Codex may send context to its provider under your account settings. The folder does not restrict what a separate client can access. For offline use, skip hosted assistants. Delete unwanted generated folders and check for synced copies.

## Hosting and sharing

Opening a GitHub Pages demo or downloading a release makes requests to GitHub. GitHub handles request metadata under its [privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). For sensitive work, choose an offline copy and a private folder outside cloud sync. Browser extensions, operating system backups and third-party clients have separate access and retention settings.

No application analytics or automatic upload of project contents was identified in the reviewed source. This does not cover modified builds or third-party services. Files you save can remain until removed. Deleting a local file does not remove copies you shared.

## Contact and reporting

For a privacy concern, use the [repository security page](https://github.com/Ronakaggit/ErrorLens-AI/security) if private reporting is enabled. Otherwise ask for a private contact channel without posting the details. Use a synthetic example. Do not post private files, logs or credentials. If you shared a secret, revoke it immediately.
