# Leaflight

An independent picture book marketplace demo. All people, books and artwork are fictional. Use one browser as an author and a fresh private window as an illustrator. No email, account signup, payments or external messages.

## Try it

1. Start as author, pick a book and publish the brief.
2. Copy the invitation to a different browser or a new private window. Join as an illustrator, choose a portfolio sample and a note, then apply.
3. Return to the author window. Refresh or wait six seconds, then shortlist the application. Return to the illustrator to see the new status.
4. Open the invitation in a fresh independent tab to try a second illustrator. Only the owner of the brief sees all applications.

Each space expires after one hour. Keep each tab open. Reloading preserves its temporary account. Closing the tab may lose access. The invitation allows joining as a new illustrator. It never gives access to the author account.

## Run locally

Use Node.js 24. From the repository root run `npm test` and `npm run dev`. Open the local server on port 3000. No dependencies or secret keys are required. The local development adapter uses in-memory SQLite and loses data when stopped.

## Architecture

The Worker serves both the interface and the same-origin API. The server issues random per-session credentials and persists only their SHA-256 digests. The browser stores its own session credential in sessionStorage. The server derives roles and ownership from the database on each request. Hosted storage uses a D1 binding named DB with the migration under drizzle. Expired rows become inaccessible, then are cleaned in batches on account creation.

Only preset books, illustrations and notes can be submitted. This prototype has no account recovery, verified identity, uploads, production abuse controls or payment system.

GitHub Pages serves the entry link. The hosted Worker serves the application. Run the development server to test the application locally instead of opening the entry file.
