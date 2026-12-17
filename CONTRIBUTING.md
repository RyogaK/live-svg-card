# Test a change

The module in `dist/live-svg-card.js` is the source and the distributed file. Edit it directly. Keep it standalone. Use synthetic values in examples, tests, screenshots and issues.

Use Node.js 22 and Python 3.11 in a clean environment.

```sh
python3 -m venv .venv
. .venv/bin/activate
npm ci --ignore-scripts
python3 -m pip install -r tests/requirements.txt
npx --no-install playwright install chromium
npm test
node tools/check.mjs examples/solar.yaml
npm run preview
git diff --check
```

The tests load the distributed module in headless Chromium. Jinja renders the example YAML with simulated sensor values. The WebSocket subscription is simulated too. Verify the examples in Home Assistant before release. Exercise the card picker, unavailable sensors, repeated updates and view changes on narrow and wide dashboards. Check that the browser releases old subscriptions and that moving dots continue to animate.

# Workflow dependencies

Use the [official GitHub CLI extension](https://github.com/github/gh-actions-lock) after editing `uses` in a workflow. Run `gh actions-lock`, review the resolved commits and repository IDs, then run `gh actions-lock --verify`. Commit the workflow and `.github/workflows/actions.lock` together. Use `--verify-local` for a quick offline coverage check.

The lockfile pins the HACS action's Git commit. Its upstream Docker image uses the mutable `ghcr.io/hacs/action:main` tag. Check that warning when reviewing workflow changes.

# Release checklist

1. Review the full Git history, author metadata, workflows and preview for private content. Confirm that the version in both npm files matches the planned release. Keep npm publishing disabled.
2. After the owner approves publication, make the repository public. Verify the description, topics, issues and MIT license. Run **Validate** manually after the visibility change. The HACS job runs only on public repositories and must pass without ignored checks. The browser tests run on pushes and pull requests.
3. Test installation by URL on a clean Home Assistant profile. Check both dashboard resource registration and the clock preview. Test the actual examples against sensors.
4. Publish a full GitHub release for the tested commit. Attach the same `dist/live-svg-card.js` as `live-svg-card.js`. Verify the downloaded asset and the version used after refresh. A tag alone does not count.
5. To request a catalog entry, follow the [catalog guide](https://contributors.home-assistant.io/marketplace/guides/catalog/). Add `RyogaK/live-svg-card` in order in the `plugin` list of `hacs/default`. Include the release and the successful HACS validation run in the pull request.

[Dashboard packaging](https://contributors.home-assistant.io/marketplace/guides/dashboard/) · [HACS validation](https://www.hacs.xyz/docs/publish/action/)
