# @astl/devkit

`astl` CLI: validate, compile and run conformance fixtures.

## Install

```sh
npm install --save-dev @astl/devkit
```

## Use

```txt
astl validate <files...> [--json] [--locale <tag>]
astl compile <file> --out <dir> --key-out <file> --salt <salt> [--secret-env <NAME>]
astl conformance [dir] [--update]
```

For example, in npm scripts:

```json
{
  "scripts": {
    "check:exercises": "astl validate exercises/*.html --locale en",
    "build:lesson": "astl compile lesson.html --out public/lesson --key-out private/lesson.key.json --salt lesson-42"
  }
}
```

`compile` writes the public view to `--out` and the private answer key to `--key-out`, never inside `--out`. It
reads the secret, at least 16 bytes, from the environment variable `--secret-env` names (`ASTL_SECRET` by default).

## This package or @astl/astrolabe

`@astl/astrolabe` does not include the CLI. Pick `@astl/devkit` to check exercises in CI, compile them at build time,
or run the conformance fixtures of components of your own.

Documentation: <https://astrolabe.starship.education/reference/cli/>

## License

Apache-2.0, see [LICENSE](https://github.com/starship1337/astrolabe/blob/main/LICENSE).
