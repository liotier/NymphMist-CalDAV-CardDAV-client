# Recorded server responses

Exchanges captured from a real server through the reference proxy, replayed by unit tests that need a server behaviour the test stack does not offer.

## `radicale/`

- **Server**: Radicale 3.9.3 (the version pinned in `test/servers/radicale/requirements.txt`), behind nginx with the reference configuration, seeded with `test/fixtures/seed/`.
- **Scenario**: discovery for the account `alice`, then a refresh that synchronises every collection by ETag comparison (`useSyncCollection: false`).
- **Files**: `exchanges.json` lists each request (method, path, `Depth`, body) with the status and content type of its response; `NN-method.xml` holds each response body, **verbatim**. No credentials are recorded: request headers are not kept, and the test passwords are random per run.
- **Edits**: none in the files. Radicale supports `sync-collection`; to test the fallback of 3.4 step 3 against a server that does not, the unit tests remove the `sync-token` properties and the `sync-collection` report from the home-set listing in code, before replaying it (`packages/core/test/sync/recorded.test.ts`). Every other change a test makes is also made in code, next to its assertions.
- **To record again**: `NM_RECORD=1 npx vitest run --project integration test/integration/record.integration.test.ts`, then review the differences.
