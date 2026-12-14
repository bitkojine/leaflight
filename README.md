# Leaflight

[Open the live marketplace demo](https://bitkojine.github.io/leaflight/)

Leaflight is an independent, AI-assisted portfolio prototype for matching picture-book authors with illustrators. The artwork is AI-generated. The profiles, offers and stories are fictional. Use fictional material only. No email, payment or registration is required.

## Try it in a minute

* **Explore** the gallery by style, availability and maximum price. Save a favourite or open a sample book brief. The six profiles and book ideas are built in.
* **Compare** three fictional offers with **Try a sample project**. Shortlist one and undo the decision. Sample applicants cannot chat.
* **Test a real handoff** in a fresh tab. Choose **Post a brief**, edit the concept, reader age, style, deliverables, budget and deadline. Turn off the example applications and publish. Keep this author tab open.
* Copy the invitation into a private window or another browser. Choose **Join as illustrator**. Pick a sample or upload a small fictional image, add an approach, fee and timeline, then send the application.
* Return to the author and refresh. Shortlist the applicant and send a message with an optional image. Refresh the illustrator to check the decision and reply. A third fresh session with the same invitation can read the brief and apply independently. It cannot see the earlier application or its conversation.

Each space lasts an hour from creation. Leave or close the tab to discard the local credential. There is no account recovery. Anyone with the invite can join while the space has capacity. Do not share real manuscripts, private images or personal details.

## How it works

```mermaid
flowchart LR
  G[GitHub Pages] -->|HTML and WebP| A[Author tab]
  G -->|HTML and WebP| I[Illustrator tab]
  A <-->|HTTPS JSON| W[Hosted Worker]
  I <-->|HTTPS JSON| W
  W <-->|Bound SQL queries| D[(Cloudflare D1)]
```

**Frontend.** GitHub Pages serves the root of main. [index.html](index.html) contains the HTML, CSS and JavaScript. The artwork grid uses one WebP sheet derived from artwork.png. Search and filters run in the browser. Favourites live in localStorage and are shared by tabs on that origin. The active account uses sessionStorage. The visible workspace polls every six seconds and offers manual refresh. Reloading restores server state while the credential is valid. Draft edits are transient.

**Backend.** On the public Pages origin the browser sends requests to [the public API host](https://leaflight-handoff.fshfgh.chatgpt.site/). The managed Sites deployment runs [worker/index.js](worker/index.js) with a Cloudflare D1 binding named `DB`. It can serve the same UI at its root. Local development uses same-origin requests. Pages publishes static files only. A GitHub commit cannot update the hosted Worker or its database.

**Identity and storage.** The Worker generates a random bearer token at creation or join, stores a SHA-256 digest and returns the raw token once. The browser sends it in `X-Leaflight`. The invite fragment contains the space ID and grants no author rights. The server looks up role, space and expiry on every protected action. CORS allows the Pages origin. CORS alone provides no account isolation. No privileged database credentials ship to the browser.

The [migrations](drizzle/) create and extend the members table. The author row holds the brief. Each illustrator row holds one application, shortlist flag, optional sample, conversation and a map of attachments. Example rows have no interactive owner. Queries restrict reads by space and participant. Expired rows become inaccessible and later creation or join requests clean up batches of up to 128. Expiry does not guarantee immediate physical deletion. Capacity is 13 members per space including examples, 5,000 active members overall and 30 messages per application with a separate media limit.

### API

Use JSON POST requests under `/api/`. OPTIONS handles preflight. Responses are marked no-store.

| Action | Caller | Result |
| --- | --- | --- |
| create | Visitor | New author and empty space |
| publish | Author | One brief, optionally with three example offers |
| join | Visitor with published space ID | New scoped illustrator credential |
| state | Member | Brief and all visible applications with message metadata |
| apply | Illustrator | One offer with a chosen or uploaded sample |
| shortlist | Owning author | Set or clear an applicant's selection |
| message | Author or corresponding applicant | Append text and optional image to a real application |
| sample, attachment | Same participants | Fetch image separately from the main state |

Invalid inputs return 400, invalid sessions 401, forbidden operations 403, unavailable resources 404, duplicate or capped actions 409, oversized declared requests 413, unsupported content 415, exhausted account capacity 429 and storage failures 503. If connectivity fails after a write, refresh before retrying.

### Images and production scope

The browser accepts JPEG and PNG up to 5 MiB. It draws to a canvas at up to 720 pixels on the longest side and compresses to a JPEG data URL capped at 88,000 characters. The Worker checks size and format and stores the preview in D1. The original stays on the device. This is a bounded demo with lightweight validation.

For large portfolios, use signed direct uploads into private object storage. Validate and decode in an isolated processing job, strip metadata, generate responsive WebP or AVIF derivatives and retain dimensions and object keys in SQL. Serve approved sizes through a CDN with versioned caching, srcset and lazy loading. Authorize private attachments separately.

Permanent identities, self-service profiles, large multi-image portfolios, public user-posted listings, targeted inbox invitations, account-synced favourites, email delivery, admin moderation, taxonomy management and reporting remain outside this prototype. Production would also need dedicated origin isolation, abuse controls, retention policies, backups and monitoring.

## Run locally

Use Node.js 24 with built-in SQLite. The core app and HTTP suite need no dependency installation.

```sh
npm test
npm run dev
```

Open [localhost](http://127.0.0.1:3000/). The [HTTP adapter](scripts/http.mjs) passes requests to the Worker. [The SQLite adapter](scripts/db.mjs) applies both migrations to an in-memory database at startup. Restarting clears the local database.

### Test layers

* [Access checks](scripts/test.mjs) exercise four credentials in two spaces, application ownership, duplicates, expiry and reversible decisions.
* [HTTP end-to-end checks](scripts/e2e.mjs) start a temporary loopback server and exercise the Worker through fetch and SQLite. They cover normal flows, preflight, malformed requests, wrong origins, validation, duplicate writes, isolation, inaccessible images, capacity and expiry. A separate injected database failure checks a safe 503 response.
* [Browser tests](scripts/marketplace.spec.mjs) use Playwright with isolated Chromium contexts and a mobile viewport. They cover the handoff, upload and messaging, invalid invitations, file errors, budget correction and recovery from network and service errors. Leave port 3000 free.

```sh
npm install
npx playwright install chromium
npm run test:browser
```

The suites use local data. They do not measure hosted D1 performance, real device behaviour or every possible network race.

## Release order

1. Back up persistent data before schema changes. Apply numbered SQL migrations in order once per database. Bind the database as DB. The hosted service manages its own binding configuration outside this public repository.
2. Deploy the Worker with the compatible schema first. The hosted build supplies the root HTML as a string named `page` with the WebP embedded. A standalone adapter can instead supply `env.preview` and serve the asset separately as the local server does.
3. Publish main through GitHub Pages. For a fork, update the frontend origin and API host in index.html and the allowed Pages origin in the Worker together.
4. Verify the canonical URL, invitation in a second session, application, reload, shortlist, message and third-session isolation. If a release fails, restore the compatible UI and Worker versions and retain additive schema changes until a safe migration is ready.

