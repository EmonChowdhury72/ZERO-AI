# Phase III Part 1 (author)
Run: npm test 21/21 (Node 22, mocked provider); tsc 6.0.3 on server files with stand-in Node declarations.
Not run: npm install, project typecheck (TS 5.9), build, audit, browser, live Groq call.

# v0.2.1 verification (author)
Run: data tests (6, Node 22); TypeScript syntax check of page.tsx and components.
Not run: type check, build, browser, audit, KaTeX override.
Tests cover state functions, not their wiring in the page.
Browser checks to do:
1. Tick a stage before sending, press New Research: unticked.
2. Type and attach in chat A, open B: empty. Return to A: restored.
3. Send, reload within one second: Retry request appears and works.
4. Equations render correctly after the KaTeX change.
