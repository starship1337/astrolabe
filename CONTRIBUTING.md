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

## Issues

Open an issue before a change of any size, and say in it what should happen: a bug with the smallest source that shows
it and an "Expected" line for each thing that should happen instead, a feature with its problem, proposal and
acceptance criteria. How to write one, decide where a fix belongs and pick labels:
[contributing/issues-and-pull-requests.md](contributing/issues-and-pull-requests.md).

## Before you open a pull request

- Read [AGENTS.md](AGENTS.md): package boundaries, conventions and the definition of done apply to everyone. Then the
  guide for your area: [components](contributing/components.md), [testing](contributing/testing.md),
  [docs and examples](contributing/docs-and-examples.md).
- Add tests at the right level and keep `pnpm check` green. Pull requests run the quick CI checks; the browser
  tests, e2e and `pnpm check:visual` run in `full.yml`, started by hand before a merge and three times a day on
  main, so run them locally first.
- Update the docs and the examples in the same pull request, and describe it as
  [contributing/issues-and-pull-requests.md](contributing/issues-and-pull-requests.md#pull-requests) says.
- A change users of a public package notice comes with a changeset: run `pnpm changeset` and commit the file it
  writes ([RELEASING.md](RELEASING.md)).
- New dependencies need a one-line reason in the PR, an exact version in `pnpm-workspace.yaml` and a release older
  than 14 days.
- Write original work only. Do not paste code from other projects whose licence you cannot sign off under the DCO.
- UI strings go into message catalogs; update both English and Polish.

## Reporting security issues

See [SECURITY.md](SECURITY.md). Do not open public issues for vulnerabilities.
