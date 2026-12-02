# Contributing

Thank you for helping. Astrolabe is Apache-2.0 licensed and uses the Developer Certificate of Origin (DCO).

## Sign your commits (DCO)

Every commit needs a `Signed-off-by` line certifying the [DCO](DCO):

```bash
git commit -s -m "feat(engine): explain what and why"
```

## Set up

```bash
pnpm install
pnpm browsers     # Chromium for browser tests, once
pnpm check        # lint, boundaries, logical CSS, types, tests
```

All commands: see the table in [README.md](README.md#develop).

## Before you open a pull request

- Read [AGENTS.md](AGENTS.md): package boundaries, conventions and the definition of done apply to everyone.
- Add tests at the right level and keep `pnpm check` green. Pull requests run the quick CI checks; the browser
  tests, e2e and `pnpm check:visual` run in `full.yml`, started by hand before a merge and three times a day on
  main, so run them locally first.
- A change users of a public package notice comes with a changeset: run `pnpm changeset` and commit the file it
  writes ([RELEASING.md](RELEASING.md)).
- New dependencies need a one-line reason in the PR, an exact version in `pnpm-workspace.yaml` and a release older
  than 14 days.
- Write original work only. Do not paste code from other projects whose licence you cannot sign off under the DCO.
- UI strings go into message catalogs; update both English and Polish.

## Reporting security issues

See [SECURITY.md](SECURITY.md). Do not open public issues for vulnerabilities.
