# Literature discovery (v0.3.1)
Install over v0.3.0, then:

    npm.cmd version 0.3.1 --no-git-tag-version
    npm.cmd ci; npm.cmd test; npm.cmd run typecheck; npm.cmd run build; npm.cmd audit

Add to .env.local (optional): CROSSREF_MAILTO, OPENALEX_API_KEY (free key from openalex.org; do not buy credit). Restart the server.

## Behaviour
- With a key, search uses OpenAlex and falls back to Crossref; without one, Crossref only and no open-access filter.
- OpenAlex calls are capped at 100 a day (OPENALEX_DAILY_LIMIT, max 500), per server process, resetting at 00:00 UTC. Crossref runs one request at a time.
- DOI lookup asks Crossref, plus OpenAlex (doi filter, which also matches secondary DOIs) when keyed. A match says nothing about scientific validity or peer-review quality.
- Missing retraction or correction notices do not guarantee integrity.
- Cache 10 minutes; 20 provider calls per minute; 5 pages of 10. All in memory.
- app/api/literature/route.ts -> lib/server/literature/providers.ts (Provider interface). lib/literature.ts holds the schema and exports, the extension point for Prompt 03.3B.

## Limitations
- Related versions are detected only through OpenAlex or a differing DOI returned by Crossref.
- Differences in name spelling can be reported as author conflicts.
- Limits reset when the server restarts.
- Not tested against the live Crossref or OpenAlex APIs.
- Duplicates are removed within one response, not across pages. Some duplicates without DOIs remain.
- Citations are a basic format; check them against your style guide. Saved records are not refreshed.
- Retraction indicators depend on provider metadata and differ between providers.
- Leaving the search screen discards the results.

## Browser checks
Topic search, DOI lookup, year and sort options, paging, cancel, save and remove, assign a project, copy, both downloads, old notes intact, 375px width, keyboard only.
