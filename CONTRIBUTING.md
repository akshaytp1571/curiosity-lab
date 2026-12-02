# Contributing to Curiosity Lab

Small, focused improvements are welcome: clearer controls, a rendering fix, a useful test, better documentation, or a carefully explained experiment.

## Set up

Use Node.js 20 or newer. From your checkout:

~~~sh
npm ci
npm run build
npm test
npm start
~~~

Open http://127.0.0.1:4173. For browser tests, install the pinned Playwright version from the lockfile and its Chromium binary:

~~~sh
npx playwright install chromium
npm run test:browser
~~~

The browser download is only needed for development tests. Running the built app requires no package installation. The browser suite starts and stops its own server on an available loopback port. TEST_URL optionally targets an existing instance, and PLAYWRIGHT_MODULE optionally selects another installed Playwright module.

## Make a focused change

1. Create a branch in your fork or checkout.
2. Edit the relevant file under [src/](src/), rather than editing the generated index.html directly.
3. Add a meaningful test for changed behavior, or update documentation for a documentation-only change.
4. Run the build and checks appropriate to your change.
5. Include the rebuilt index.html when source changes affect the application.
6. Open a GitHub pull request explaining the problem, the behavior after the change, and how you checked it.

Keep unrelated formatting and refactors out of a small fix. Do not commit node_modules, local settings, credentials, or transient browser captures. Use relative documentation links and avoid machine-specific paths in project files.

## Keep the application portable

- Preserve the single-file, offline experience. Avoid runtime network requests and CDN dependencies.
- Prefer browser APIs and small, readable modules over a framework for its own sake.
- Keep experiment state separate from DOM controls through the shared engine interface.
- Bound particle counts, grid sizes, history, and update work.
- Use the seeded generator for experiment randomness when repeatable resets matter.
- Match new UI colors to the theme variables and inspect both themes.
- Keep native buttons, labels, focus states, and reduced motion behavior intact.
- State mathematical assumptions and limitations plainly; do not present a toy model as a scientific simulation.

See [Architecture](docs/ARCHITECTURE.md) before changing the build pipeline or adding an experiment. The current build recognizes a narrow set of import and export forms; new module structures may require a build update.

## Checks before a pull request

For simulation or UI changes:

~~~sh
npm run build
npm test
npm run test:browser
~~~

Also inspect the changed view on a desktop and a narrow mobile width. Try keyboard navigation, paused controls, both themes, and reduced motion. Pointer changes should be checked with touch input where practical. Avoid claiming a browser or assistive-technology combination was tested unless it was actually exercised.

The Node tests check the engine, build transformation, and local server. Browser tests exercise the built file and its main interactions, including saved custom presets. A visual change can still need human review even when both suites pass.

For a documentation-only change, verify commands against package.json, check relative links, and keep descriptions aligned with the source. Add an entry under Unreleased in [CHANGELOG.md](CHANGELOG.md) for a user-visible change.

## Report a bug

Use the repository's GitHub issue tracker. Include the experiment and preset, browser and operating system, steps to reproduce, expected and actual behavior, and relevant slider values. A seed and canvas dimensions help when investigating a pattern; a seed alone does not record pointer history or frame timing. Attach a screenshot or exported PNG if it explains the problem. Remove private information from logs before sharing them.

## License

By submitting a contribution, you agree that it may be distributed under the project's [MIT license](LICENSE).
