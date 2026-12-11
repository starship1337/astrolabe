# Releasing

The ten public packages (`@astl/astrolabe` and the single packages it is built from) share one version: they
form one fixed group in [.changeset/config.json](.changeset/config.json), so a change to any of them moves all ten.
[.github/workflows/release.yml](.github/workflows/release.yml) publishes them to npm with trusted publishing (OIDC,
no npm token) and provenance, pushes a tag per package (`@astl/core@0.1.0`) and creates one GitHub release,
`@astl/astrolabe@<version>`, with `packages/astrolabe/dist/cdn/astrolabe.standalone.js` attached: the one-file
bundle, under the same name in every release, so `releases/latest/download/astrolabe.standalone.js` is the newest.

Nothing is published yet. The workflow skips every job until the repository is public and its Actions variable
`RELEASE` is `true`, which the owner sets in step 7 of the one-time setup.

## One-time setup (the owner)

npm adds a trusted publisher only to a package that exists, so each package is published once by hand, as an empty
placeholder, before the workflow publishes the real 0.1.0. The order matters:

1. **npm account.** Turn on two-factor authentication (`npm trust` needs it, and so does the lock-down in step 10).
2. **The npm org `astl`** (the scope `@astl`), on the free plan, "Unlimited public packages"
   (<https://docs.npmjs.com/creating-an-organization>). Check first that the scope is still free: on 2026-11-01
   `https://registry.npmjs.org/-/org/astl/package` returned 404 "Scope not found" (a scope someone holds returns
   `{}`). The scope `@astrolabe` belongs to another account, and npm does not hand names over on request
   (<https://docs.npmjs.com/policies/disputes>).
3. **The repository stays public** ([after the first push](#after-the-first-push)): npm generates no provenance
   for a private repository, "even when publishing public packages" (<https://docs.npmjs.com/trusted-publishers>).
4. **GitHub settings.**
   - Settings > Actions > General > Workflow permissions: turn on "Allow GitHub Actions to create and approve pull
     requests", or the workflow cannot open the version pull request (<https://github.com/changesets/action>).
   - Settings > Environments: the publish job runs in the environment `npm`. GitHub creates it on the first run;
     create it before to add required reviewers or to allow only `main`.
5. **The placeholders**, from any folder outside the repository, after `npm login`:

   ```sh
   for name in astrolabe components core devkit editor editor-tiptap engine player server tokens; do
     dir=$(mktemp -d)
     printf '{
     "name": "@astl/%s",
     "version": "0.0.0",
     "description": "Placeholder for the trusted publishing setup. Use 0.1.0 or later.",
     "license": "Apache-2.0",
     "repository": { "type": "git", "url": "git+https://github.com/starship1337/astrolabe.git" }
   }\n' "$name" > "$dir/package.json"
     (cd "$dir" && npm publish --access public)
   done
   ```

   npm asks for the second factor on each publish.
6. **A trusted publisher on each package**, right before step 7: a new one must "complete its first successful
   publish within 2 days" (<https://docs.npmjs.com/trusted-publishers>). On npmjs.com, each package > Settings >
   Trusted publishing > GitHub Actions: organization or user `starship1337`, repository `astrolabe`, workflow
   `release.yml`, environment `npm`. Allow `npm publish`: configurations made after 2026-09-03 allow only
   `npm stage publish` until told otherwise, and Changesets cannot stage (<https://changesets.dev/guide/automating>).
   npm does not check the fields when it saves them, and they are case-sensitive. With npm 11.15.0 or later, the
   same from the terminal (<https://docs.npmjs.com/cli/v12/commands/npm-trust>):

   ```sh
   for name in astrolabe components core devkit editor editor-tiptap engine player server tokens; do
     npm trust github "@astl/$name" --file release.yml --repo starship1337/astrolabe --env npm --allow-publish
   done
   ```

7. **Turn the workflow on.** Settings > Secrets and variables > Actions > Variables: `RELEASE` = `true`. Then
   Actions > release > Run workflow (or the next push to main) opens the version pull request "release: version
   packages": 0.0.0 to 0.1.0 for all ten, a CHANGELOG.md each, `.changeset/first-release.md` gone.
8. **Remove the "not published yet" notes** (the README's install line and the quick start's aside) in a pull
   request merged before the version pull request.
9. **Release**: [every release](#every-release) from step 2 on. Then check the result: each package page on
   npmjs.com shows its provenance, and `npm audit signatures` in a project that installs the packages verifies them
   (<https://docs.npmjs.com/generating-provenance-statements>). Mark the placeholders:
   `npm deprecate "@astl/<name>@0.0.0" "Placeholder; use 0.1.0 or later."` for each package.
10. **Lock publishing down**: each package > Settings > Publishing access > "Require two-factor authentication and
    disallow tokens" (<https://docs.npmjs.com/trusted-publishers>). From then on only the workflow publishes.

What trusted publishing needs, all met by release.yml: a GitHub-hosted runner, `id-token: write` on the publishing
job, the workflow file named exactly as on npm, and `repository.url` in each package.json matching the repository
(<https://docs.npmjs.com/trusted-publishers>). npm states its CLI needs 11.5.1 or later and Node 22.14.0 or later;
here pnpm 12 publishes (as Changesets runs it: `pnpm publish` of each packed tarball), does the OIDC exchange itself
and adds provenance on its own to a public package from a public repository (<https://pnpm.io/cli/publish>).

## Every release

1. **A changeset with each change** that users of a public package notice: `pnpm changeset`, pick the packages and
   the bump (patch for a fix, minor for a feature, major for a breaking change; while at 0.x, a breaking change is a
   minor), write one sentence for the changelog, and commit the file it writes in `.changeset/` with the change.
   `pnpm changeset status --verbose` shows the next versions. A change no user notices needs none.
2. **The version pull request.** On every push to main with changesets waiting, the workflow opens or updates
   "release: version packages": the next version for all ten, their CHANGELOG.md, the changesets removed, the host
   app's pin (`examples/host-app/package.json`) moved to that version, as a host bumps it, and the CDN addresses in
   the READMEs and the docs moved to its minor (`apps/docs/scripts/cdn-pins.mjs`; `pnpm lint` fails on any other).
   Its version step is `node scripts/version.mjs`: `changeset version`, then the pins; run the same by hand, never
   `changeset version` alone (`pnpm host` stops when the pin and the packages differ). Its ci.yml run waits for
   approval, as the workflow's own token opened it: "Approve workflows to run" in the merge box starts it
   (<https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow>).
3. **Before merging it**, run `full.yml` on its branch, `changeset-release/main` (Actions > full > Run workflow):
   main takes it by fast-forward, so that run covers the commit that publishes, and the release workflow runs only the
   quick checks of ci.yml and the pack check, not the browser tests, e2e, `check:visual` or the host app's browser
   tests. Both runs have a `host` job: the new version's packages installed into the host app (`examples/host-app`)
   as a host installs a release, then its checks (`pnpm host`: in ci.yml its Node steps, in full.yml all of them).
4. **Merge it.** The push publishes: `pack` runs lint, types, the node tests, the build with its budgets and
   `pnpm check:pack`, then packs; `publish` publishes each version not on npm yet, pushes the tags and creates the
   GitHub release with the notes from the changelogs and `astrolabe.standalone.js`. jsDelivr and unpkg serve
   the npm tarball, so `https://cdn.jsdelivr.net/npm/@astl/astrolabe@0.28/dist/cdn/astrolabe.js` works as soon
   as the version is on npm. Then `docs.yml` builds the docs site from that commit and deploys it to GitHub Pages,
   and release.yml's `host` job checks the release as a host gets it: it waits (at most 15 minutes) until npm serves
   the new version of all ten packages, installs it into the host app and runs the app's checks
   (`pnpm host --published --wait 15`). It only reads; a failure there is a fault of the published release, to fix
   in a patch. `pnpm host --published` runs the same on any machine.
5. **If `publish` fails part-way**, re-run the failed jobs of that run: the versions already on npm (and tagged) are
   skipped, the rest are published and tagged, and the GitHub release follows.

## After the first push

Once, in the repository's settings and files:

- [x] **Private vulnerability reporting**, which [SECURITY.md](SECURITY.md) sends reporters to. Settings >
  "Security and quality" > Advanced Security > Private vulnerability reporting > Enable
  (<https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configuring-private-vulnerability-reporting-for-a-repository>).
- [x] **The docs' GitHub links**: in `starlight({...})` of `apps/docs/astro.config.mjs`,
  `social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/starship1337/astrolabe' }]` and
  `editLink: { baseUrl: 'https://github.com/starship1337/astrolabe/edit/main/apps/docs/' }`.
- [x] **`full.yml` on main**: public repositories run on GitHub's standard runners at no cost, so it ran on every
  push to main; since 2026-12-02 it runs three times a day instead, skipping a commit that passed it already.
- [ ] Then the npm setup above, from step 4 on.
