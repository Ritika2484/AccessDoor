# AccessAble testing report

The final verification ran on Windows from the `AccessDoor` npm workspace. The baseline checkout was `2acd24d`. The run used Node.js 24.21.0, npm 11.19.0, MongoDB Community 8.0.40, and Chrome 158.0.8127.109.

## Commands and results

Run the following in PowerShell from the repository root. Point `MONGODB_TEST_URI` at a disposable MongoDB instance. The port below was used for this run.

```powershell
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27188'
$env:CHROME_EXECUTABLE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
npm.cmd run release:check
```

| Command                        | Observed result                                                                                 |
| ------------------------------ | ----------------------------------------------------------------------------------------------- |
| `npm.cmd run lint`             | Passed with zero warnings.                                                                      |
| `npm.cmd run format:check`     | Passed.                                                                                         |
| `npm.cmd test`                 | 37 tests passed across five Jest suites.                                                        |
| `npm.cmd run test:integration` | 33 tests passed across four Jest and Supertest suites with real MongoDB.                        |
| `npm.cmd run build`            | Passed. Vite 8.4.2 built the production client into `client/dist`.                              |
| `npm.cmd run test:browser`     | Built the client and ran seven Chrome workflows. All seven passed, with zero failures or skips. |
| `npm.cmd run release:check`    | The complete sequence exited with status 0.                                                     |

Before the fixes, standalone lint, unit tests, and Vite build all exited successfully. The browser regressions exercised behavior that those commands missed. The pre-fix reproduction used `node --test test/browser/workflows.test.js` against the baseline build, followed by a focused run using `node --test --test-name-pattern='failed tiles' test/browser/workflows.test.js` that confirmed two initial nearby requests. Jest emitted Node's experimental VM modules warning during the final run.

## Coverage

| Area                     | Verified behavior                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Registration and login   | Added a real MongoDB registration and login round trip. It verifies email normalization, the persisted bcrypt hash, wrong-password rejection, public user fields, and token use on `/me`. The real unique index accepts only one concurrent registration for equivalent normalized emails.                                                                                     |
| JWT and authorization    | Added tests for invalid and expired JWTs and for an account gaining and losing admin access while reusing a valid token. Existing coverage checks token audience, anonymous requests, and forged role fields.                                                                                                                                                                  |
| Nearby places            | The existing suite checks the real `2dsphere` index, in-radius and out-of-radius places, metre distances, deterministic ordering, the result limit, and truncation. A new fixture with longitude greater than 90° detects latitude/longitude swaps. Existing tests cover category and multiple accessibility filters, explicit availability, and unknown observations.         |
| Privacy and moderation   | Existing integration tests cover pending and rejected places returning 404, submission ownership, admin-only queue access, approval making a venue public, meaningful rejection reasons, and concurrent decisions returning one success and one 409. Chrome confirmed a contributor can submit a fictional venue, an admin can approve it, and a visitor can then discover it. |
| Reviews and favourites   | Existing integration tests cover review ownership, one review per user and venue, idempotent saves, private lists, and verified-venue constraints. Chrome verified saving and removing a favourite, editing and deleting a review, and paging and removing the last saved venue on a page.                                                                                     |
| Scores and invalid input | Existing tests cover empty preferences, all unknown observations, partial matches, duplicate preferences, and unsupported features. The suites also cover non-finite or out-of-range coordinates, invalid filters, malformed JSON, and invalid submission, moderation, and review payloads.                                                                                    |

The integration and browser suites used separate, randomly named databases on a temporary loopback MongoDB instance. They initialized real indexes and dropped their own databases during teardown. Chrome loaded the production build through Vite preview. Local API requests went to the real Express app and MongoDB using fictional test records.

## Bugs reproduced and fixed

| Observed failure                                                                                                                                                                     | Fix and verification                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A shared `.env` using the documented `NODE_ENV=development` caused the Vite build to bundle React's development runtime. Chrome recorded two startup nearby requests instead of one. | The client build now runs with `NODE_ENV=production` via the existing `cross-env` version, declared in the client workspace and root lockfile. The Chrome regression observed one startup request. |
| Keyboard focus fell back to the page body after the review deletion dialog and its trigger unmounted.                                                                                | The reviews heading receives focus after a successful review change. The regression checks focus after deleting a review and reloading the list.                                                   |
| Keyboard focus fell back to the page body when saved-place pagination unmounted its controls.                                                                                        | The Saved Places heading receives focus before list replacement. Chrome verified focus after paging and after removing the last item on the second page, which returned the user to page one.      |

The browser failure tests hold or abort requests at the network boundary. After an injected failure, a retry reaches the real API. The final tests assert a visible loading status and `aria-busy`, an accessible error, genuine empty results from a category and accessibility filter, and that the list stays usable with failed map tiles. Chrome denied geolocation through its permission settings and the test confirmed the existing search was preserved. It also checked OpenStreetMap attribution, keyboard list and map switching, and the broken hero image fallback. Explore layout assertions ran at 390, 768, and 1280 CSS pixels. All browser workflows checked for uncaught page errors.

## Remaining manual verification

- Check the deployed HTTPS host, SPA route fallback, and API proxy using deployment configuration.
- Test live tiles and the location permission prompt and granted-location flow on physical mobile devices. The automated run exercised tile failure and location denial.
- Repeat keyboard navigation, visible focus, and screen-reader announcements in a physical assistive technology setup. Check touch interactions and layout on iOS Safari and Android Chrome, and run a desktop Firefox and Safari smoke test.
- CodeZero's VS Code extension was present, but its repository and reviewer controls were unavailable to this session. The results above come from Jest, Supertest, and Playwright running against the local application.
