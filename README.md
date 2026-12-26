# black-hole-tests

Tries [richard-burke.com](https://richard-burke.com) in the browsers people have,
on the systems they have them on: Safari on macOS, iPhone and iPad simulators, and
Chrome, Edge and Firefox on Windows. The site draws its background with WebGL, which
no test on a Linux server can speak for.

| | |
|---|---|
| `site.tgz`, `site.sha256` | The site as it is built, packed so that every machine gets the same bytes, and the checksum of each file |
| `csp.json` | The Content-Security-Policy that it is served under |
| `tools/black-hole/systems.mjs` | Opens the page in each browser through its own driver, with no packages: does it draw, how fast, does it come back from losing the GPU, and are the words and links there whatever goes wrong |
| `tools/black-hole/webkit.mjs` | The same in Safari's engine, as Playwright builds it, for the days when Safari on these Macs [draws nothing](https://github.com/actions/runner-images/issues/15474) |
| `scripts/look.mjs` | Reads a screenshot, and says whether the words can be seen |
| `machines.json` | Which browsers, on which machines |

*Actions*, *Real systems*, *Run workflow* starts it: by hand only. The site's source
isn't here.
