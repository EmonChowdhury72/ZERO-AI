# Evidence Mode (v0.3.2)
Install over v0.3.1: `npm.cmd version 0.3.2 --no-git-tag-version`, then ci, test, typecheck, build, audit. No new variables.
Needs AI_MODE=live. Abstracts need OPENALEX_API_KEY; without it records are metadata only and no AI request is made.

## Flow
The browser sends 1-3 DOIs or OpenAlex work IDs. The server retrieves them (Crossref and OpenAlex), rebuilds abstracts, passes them as delimited untrusted data, and streams a source snapshot first. Abstracts are not saved in the browser.

## Integrity rules (revised)
- Gaps, duplicates or empty words make an abstract unavailable.
- Retracted, withdrawn and related-version records are listed but not sent to the model.
- Evidence requests carry your earlier questions but no earlier AI answers, so follow-ups cannot refer back to a previous answer.

## Limitations
- Retraction detection depends on provider metadata (and "RETRACTED" or "WITHDRAWN" titles). If Crossref is unreachable its notices are missed.
- A record saved without a notice is only rechecked when used as evidence, and results are cached for 10 minutes.
- Abstracts only. Whether an abstract may be reused depends on its source; check before republishing anything.
- Crossref abstracts are not used. A related version's abstract is never used.
- Citation checks confirm identifiers, not that the abstract supports the claim. Invented authors or titles in prose are not detected.
- Prompt injection is mitigated, not eliminated.
- The default 3,500-token input budget may not fit three long abstracts; remove one or raise AI_MAX_INPUT_TOKENS with care.
- The source selection is kept in memory until a question is sent.

## Browser checks
Select from Library and from search; fourth source disabled; citation links; a record without an abstract; retracted record; reload keeps sources; switch chats; Regenerate; keyboard and 375px.
