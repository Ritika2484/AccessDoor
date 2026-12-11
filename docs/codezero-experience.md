# AccessAble AI-assisted development

The initial application was built with Codex across the workspace setup, data models, authentication, discovery, moderation, and React workflows. Git records that work from `f2371e1` through the core MVP at `94c7cf6`. Later CodeZero sessions helped trace the existing repository and plan focused improvements. Commit history verifies the implementation changes. Saved session transcripts establish which CodeZero capabilities were used.

## Initial planning restriction

The first planning transcript describes an empty checkout with an unborn `main` branch. The plan required formal human approval before implementation or writes to the checkout. The transcript also records a prompt flagged by a usage-policy check. It does not identify which part of the prompt triggered the check.

Development proceeded in small, user-directed Codex phases. Once there was a working MVP, the first CodeZero repository pass was read-only. Later feature planning sessions audited the current working tree and drafted focused plans. CodeZero required a saved Markdown plan before submitting it for approval. The sessions also followed the user's instruction to avoid terminal writes during planning, so their output included the plan text and requested a save in VS Code. The saved transcripts stop with formal approval pending. Later Git commits provide evidence of implementation.

## 1. Repository analysis and feature mapping

- **Objective and prompt.** Trace Explore from React through Express and MongoDB and back, map authentication and moderation, and identify incomplete integrations and maintainability issues. The request called for a read-only review with Code Graph and feature context where available.
- **CodeZero feature used.** Repository overview, Code Graph dependency mapping, and repository Q&A with caller tracing. The transcript records calls against the indexed repository at `94c7cf6`.
- **AI assistance.** The graph surfaced two nearby-fetch hooks and client imports from server configuration and seed folders. Caller tracing located the routes through `findNearbyPlaces` and `moderateSubmission`. The review also identified the missing review and favourite endpoints and the unused personalization path.
- **Files affected.** The review made no edits. It inspected [ExplorePage.jsx](../client/src/pages/ExplorePage.jsx), [useNearbyPlaces.js](../client/src/services/useNearbyPlaces.js), [v1.js](../server/src/routes/v1.js), [places.js](../server/src/services/places.js), [submissions.js](../server/src/services/submissions.js), and the model and test directories.
- **Technical decisions.** Reuse one nearby request contract, put the shared vocabulary in a neutral module, and build community features around the existing ownership and uniqueness constraints.
- **Independent verification and outcome.** Reading the local router mounts and declarations established 12 routes at the reviewed commit. Source inspection confirmed verified-only discovery and the conditional moderation update. The review produced a prioritized list of changes. It did not run tests or connect to MongoDB.
- **Limitation.** The indexed route inventory showed only three patterns and the indexed dependency view did not expose the workspace manifests. Local source and manifests supplied those details.
- **Screenshot placeholder.** Add a genuine capture of the repository overview and Explore dependency graph.

## 2. Reviews and favourites implementation

- **Objective and task.** Complete authenticated review and saved-place workflows, including the caller's own review, a 500-character comment limit, and paginated lists.
- **CodeZero feature used.** Prior context recall for “AccessAble reviews favourites” and the `feature-plan` playbook. The transcript shows a working-tree inspection and a plan drafted for formal review.
- **AI assistance.** The inspection found six of the seven requested routes already in the working tree. It identified the missing own-review GET, the old 2,000-character cap, and missing page-boundary assertions. The plan reused the existing routing, service, and UI components.
- **Files affected.** Community wiring landed in `b4a04ae`. The follow-up in `f728e61` changed [community routes](../server/src/routes/community.js), [placeCommunity.js](../server/src/services/placeCommunity.js), [request validation](../server/src/validation/community.js), [Review.js](../server/src/models/Review.js), [reviewPolicy.js](../shared/reviewPolicy.js), [PlaceReviews.jsx](../client/src/components/PlaceReviews.jsx), and the [community integration suite](../server/test/integration/community.test.js). The [Saved Places page](../client/src/pages/SavedPlacesPage.jsx) was part of the community wiring.
- **Technical decisions.** Scope review and favourite operations to the authenticated account and verified venue. Keep one record per user and place with compound unique indexes. Use idempotent favourite writes and share the comment limit across the client, request schema, and model. Older stored comments remain readable.
- **Independent verification and outcome.** The final release run exercised owner-only reads, concurrent writes, pagination boundaries, and repeated favourite requests against real MongoDB. Chrome verified review edits and deletions and the saved-place workflow. [Testing report](testing.md)
- **Limitation.** The planning transcript records no edits or test runs in that session. Commits and the later release checks supply the implementation and verification evidence.
- **Screenshot placeholder.** Add a genuine capture of the reviews and favourites feature-plan session.

## 3. Personalized compatibility scoring

- **Objective and task.** Save the eight agreed accessibility preferences and return a private match against the observations for a verified place.
- **CodeZero feature used.** Repository overview, repository Q&A, dependency mapping, caller tracing, and prior preference-session context.
- **AI assistance.** The caller trace identified one browser-only scorer and one caller. The local inspection showed that two server endpoints were missing and that all-unknown observations displayed as zero percent. The plan identified the existing preference storage that could be reused.
- **Files affected.** Commit `2acd24d` updated [User.js](../server/src/models/User.js), [the shared catalogue](../shared/placeCatalog.js), the [auth](../server/src/controllers/authController.js) and [place](../server/src/controllers/placesController.js) controllers, [ProfilePage.jsx](../client/src/pages/ProfilePage.jsx), [AuthProvider.jsx](../client/src/components/AuthProvider.jsx), and [PlaceCompatibility.jsx](../client/src/components/PlaceCompatibility.jsx). It moved the calculation to [the server compatibility service](../server/src/services/compatibility.js).
- **Technical decisions.** Alias `preferredFeatures` over the existing storage. Keep accessible seating in the venue catalogue. Score available observations over all selected features and return a null score for no selections or all-unknown observations.
- **Independent verification and outcome.** [Unit tests](../server/test/compatibility.test.js) cover all available, all unavailable, mixed, empty, unknown, duplicate, and obsolete preference cases. Integration and browser checks exercise persisted preferences, private scoring, and distinct empty states. [Testing report](testing.md)
- **Limitation.** One repository query returned no answer. Local source filled the gap. The plan transcript records no test execution. The score depends on what contributors have observed at the venue.
- **Screenshot placeholder.** Add a genuine capture of the CodeZero caller trace for the original client scorer.

## 4. Security review and targeted improvements

- **Objective and task.** Review authentication and authorization, private data and place visibility, request validation, concurrent writes, rate limiting, and maintainability. The later audit request asked for a read-only report before edits.
- **CodeZero feature used.** The earlier repository Q&A and caller tracing supplied context about authentication, discovery, and moderation. The available record does not confirm a completed run of the standalone Security Reviewer.
- **AI assistance.** The repository review identified the signed-in search quota gap, a second profile request that could make successful registration look like a failure, and offset paging risks in the changing moderation queue. It also traced the public visibility and atomic status checks already present in the backend.
- **Files affected.** Review follow-ups in `b4a04ae` include [places routes](../server/src/routes/places.js), [nearby validation](../server/src/validation/places.js), [the submission service](../server/src/services/submissions.js), [AuthProvider.jsx](../client/src/components/AuthProvider.jsx), and [community integration tests](../server/test/integration/community.test.js). The read-only audit itself did not change files.
- **Technical decisions.** Bound signed-in nearby searches by account and keep a separate anonymous quota. Deduplicate requested features. Use the registration or login response to initialize the frontend session. Adopt cursor pagination in the admin UI and keep moderation decisions conditional on pending status.
- **Independent verification and outcome.** Integration tests verify live database roles, verified-only responses, separate search quotas, private response behavior, and concurrent moderation. Browser tests verify the contributor-to-admin approval flow. [Testing report](testing.md)
- **Limitation.** The corrections are supported by source and regression checks. They do not establish a complete security audit or third-party certification.
- **Screenshot placeholder.** Add a genuine capture of the CodeZero repository findings used in the security review.

## 5. Testing and debugging

- **Objective and task.** Run a final release check, close gaps in the authentication and geospatial suites, and verify real browser workflows and failure states.
- **CodeZero feature used.** No new CodeZero test execution was confirmed in this pass. The earlier feature and caller map informed which workflows were traced. The VS Code extension was installed, but this session could not access its repository and reviewer controls.
- **AI assistance.** Codex read the existing tests, added real-Mongo authentication coverage and a coordinate-order case, and created browser regressions for loading, retry, responsive layouts, keyboard focus, denied location, failed tiles, and broken images.
- **Files affected.** Commit `9d2e085` added or updated the [auth](../server/test/integration/auth.test.js) and [place](../server/test/integration/places.test.js) integration tests, [browser workflows](../test/browser/workflows.test.js), [review UI](../client/src/components/PlaceReviews.jsx), [Saved Places](../client/src/pages/SavedPlacesPage.jsx), [client build script](../client/package.json), and [testing report](testing.md).
- **Technical decisions.** Use independent disposable databases with real `2dsphere` indexes. Exercise the production client against the real API and inject network failures at the browser boundary. Restore focus to stable headings when list controls unmount and force production mode in the client build.
- **Independent verification and outcome.** `npm.cmd run release:check` passed with 37 unit tests, 33 MongoDB integration tests, and seven Chrome workflows. Lint, formatting, and the production client build passed. The browser regressions verified the focus fixes and one startup nearby request.
- **Limitation.** The run exercised Chrome and local infrastructure. The [testing report](testing.md) lists deployment, live map tiles, physical devices, and screen readers as remaining manual checks.
- **Screenshot placeholder.** Add a genuine capture of the local release-check output. Use the CodeZero panel only to document its observed availability or limitation.
