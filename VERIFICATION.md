# v0.3.2 revised verification (author)
Run: npm test 54/54 (Node 22, mocked providers); the 48 earlier tests pass with unchanged expectations. Syntax check of page and components; tsc 6.0.3 on chat route, client and data library with stand-in Node declarations.
Not run: npm ci, project typecheck, build, audit, browser, live Groq, Crossref or OpenAlex calls. Streaming link display and other component behaviour have no automated tests.

# v0.3.2 verification (author)
Run: npm test 48/48 (Node 22, mocked providers); syntax check of page and components; tsc 6.0.3 on chat route, client and data library with stand-in Node declarations.
Not run: version bump, npm ci, project typecheck, build, audit, browser, live Groq, Crossref or OpenAlex calls. Components have no automated tests.

# v0.3.1 revised verification (author)
Run: npm test 42/42 (Node 22, mocked providers); syntax check of page and components; tsc 6.0.3 on the literature route and data library with stand-in Node declarations. One existing expectation changed: a mismatched Crossref DOI is now 'related', not 'not_found'.
OpenAlex year-range, open_access.is_oa and doi filter syntax checked against help.openalex.org.
Not run: version bump, npm ci, project typecheck, build, audit, browser, live Crossref or OpenAlex calls. Components have no automated tests.

# v0.3.1 verification (author)
Run: npm test 36/36 (Node 22, mocked providers); syntax check of page and components; tsc 6.0.3 on routes and libraries with stand-in Node declarations.
Not run: version bump, npm ci, project typecheck, build, audit, browser, live Crossref or OpenAlex calls. Components have no automated tests.

# v0.3.0 verification (author)
Run: npm test 30/30 (Node 22, mocked fetch); syntax check of page and components; tsc 6.0.3 on route and client with stand-in Node declarations.
Project lead: Part 1 live inference and streaming verified; Part 2 live browser integration unverified.
Not run (by the author): version bump, npm ci, project typecheck, build, audit, browser (desktop, mobile, keyboard, rendering), live Groq call.
Page wiring is not covered by automated tests; follow the browser checks in docs/PHASE-3.md.
