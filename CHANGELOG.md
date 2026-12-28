# 0.3.2 (revised)
- Contiguous-only abstracts, exact work ID matching, evidence context isolation, strict source snapshots, retracted records excluded, duplicate and quota checks before retrieval.

# 0.3.2
- Evidence Mode: up to three records, server-retrieved abstracts, source identifiers with citation checks, saved source snapshots.

# 0.3.1 (revised)
- Field-level metadata merging, related-version and malformed DOI outcomes, stable BibTeX keys, daily OpenAlex limit, Crossref queue, stale-result handling.

# 0.3.1
- Literature search and DOI lookup (Crossref, OpenAlex), saved records in Library, citation copy, BibTeX and RIS export.

# 0.3.0
- Review fixes: 4,000-character validation with counter, persistent truncated status, strict stream event checks, cooldown-disabled controls, mode kept in step with the server.
- The interface uses /api/chat: streaming, Stop, Retry, Regenerate, partial and truncated notices, cooldowns, mode label and disclosure.
- Attachment names are no longer added to messages. <br> renders as a line break; raw HTML stays disabled.

# Unreleased (Phase III, Part 1)
- Added /api/chat with Groq provider, validation, bounded context, local limits and mocked tests.
- Added .env.example.
- Review fixes: one terminal outcome per stream, empty/truncated/malformed handling, request and token quotas, concurrency, origin and body-size checks, safe duplicate cleanup.

# 0.2.1
- New Research resets unsaved roadmap progress.
- Drafts and attachment names are kept per conversation (in memory; cleared on reload).
- Requests interrupted by a reload show a Retry request button.
- Added three regression tests.

# 0.2.0 (unverified build)
- Fixed: mobile menu button showing on desktop; drawer focus; shared roadmap progress; uncancellable replies; starters overwriting drafts.
- Added: auto-growing composer, simulated Stop, local persistence, Projects, Library, Settings, Profile, code block styling, data tests.
- Security: Next-scoped PostCSS override. KaTeX advisory GHSA-238p-pmpm-9mq7 deferred (fix needs 0.18.2, outside ^0.16).
- Not done: lockfile (generate locally), component and browser tests.
