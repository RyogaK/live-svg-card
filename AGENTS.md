# Live SVG Card

For a user's dashboard YAML, follow [SKILL.md](SKILL.md) and check the result with [the offline tool](docs/check.md). Prefer a standalone card in the requested location. Keep personal sensor values and preview files out of Git.

For changes to the project, [CONTRIBUTING.md](CONTRIBUTING.md) describes the test environment. The single distributed file in `dist/` must remain independent of authoring tools. Keep the schema and checker in sync with settings and SVG support. Run `npm test` and `git diff --check`. Regenerate the preview if its examples change. Separate offline checks from HA verification and publication.
