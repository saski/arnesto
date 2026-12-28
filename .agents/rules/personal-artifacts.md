<!-- last_updated: 2026-12-28 -->
<!-- version: 1.0 -->
# Personal Artifacts

This module extends `base.md` when drafting emails, generating PDFs, or referencing files under `~/Documents`.

- PDFs: show full text in chat; await explicit approval before generation.
- Gmail drafts/emails: default to HTML wrapped in `<div dir="ltr"><div class="gmail_default" style="font-family:arial,helvetica,sans-serif;color:#666666">...</div></div>` (no explicit black) unless plain text or another style is requested.
- For local Documents files, share the verified Google Drive link (state if unfound; never invent it) and, in Codex Desktop, a clickable absolute local path.
