# EDMO 360 · Campaign planner

A marketing reviewer at fictional Connected University can turn one event brief into a funded channel plan, review ad and registration content, and simulate launch. No real ads, payments or student records are involved.

## Run locally

Use **Node.js 24** with npm. From the folder containing package.json run the following in order.

```sh
npm ci
npm run build
npm test
node smoke.mjs
npm start
```

Open http://localhost:3000. No external model or database account is required. The first install needs internet. After that, templates work offline. The smoke check uses temporary storage and port 32189. The app uses port 3000 by default. Rebuild after UI changes.

## A two-minute walkthrough

1. Generate the sample Online MBA plan. The initial allocation forecasts 145 of 150 registrations for $4,000. Choose **Try this split** and save. Moving $120 from Google Search to retargeting reaches 150 without additional spend.
2. Approve the plan. This fixes the channel list and generates four ads, one shared landing page and one registration form.
3. Enter “Guaranteed admission” as the Google headline and save. Approval is blocked. Regenerate and approve. On the registration form, remove consent, save and see the block. Restore it before approval.
4. Approve every asset. Edit an approved asset to show that only its approval is revoked. Approve the revision, review, confirm the simulation and reload. Open the audit log to see the decisions.
5. Use Maya Chen's profile menu to switch to Admissions. The planner disappears. A GET to /api/planner in this role returns HTTP 403. The demo owner can restore Marketing.

## Architecture

```mermaid
flowchart TD
  UI[React and TypeScript] -->|JSON commands| API[Node HTTP and session checks]
  API --> Rules[Validated campaign transitions]
  Rules --> Checks[Copy and consent checks]
  Rules --> Generator[Template or optional LLM]
  API -->|Revision-checked write| DB[(SQLite)]
```

- **app/page.tsx** renders the brief, forecast, asset editor and launch review. The browser shows early feedback. Only a successful server response updates saved state.
- **domain/http.ts** resolves an opaque HttpOnly session, checks the role and loads the matching workspace. A request cannot specify a workspace or actor. A stale revision returns 409. The final update also checks Marketing access.
- **domain/planner.ts** validates commands using strict Zod schemas. It applies changes to a copy and adds audit entries before persistence. Clients cannot supply approval flags, estimates or costs. Launch checks every asset again and requires explicit confirmation.
- **domain/content.ts** contains channel assumptions, validation, a deterministic generator and an optional model adapter. The shared generator contract returns a headline and description. A form also has a consent field. Set OPENAI_API_KEY only in the server environment to opt into external generation. This sends fictional brief data to the model. The live provider is untested. Never put keys in files committed to Git.
- **server.mjs** serves the compiled client and adapts Node SQLite to the small D1-compatible query interface used by the handler. **tests/planner.test.mjs** exercises transitions, validation, roles, persistence and conflicting writes. **smoke.mjs** drives the running server through launch and a restart.

## Data model and trade-offs

| Table | Columns | Purpose |
| --- | --- | --- |
| sessions | token, workspace, role, expires | Seven-day demo access. A separate owner credential restores the demo role. |
| workspaces | id, revision, payload | One JSON snapshot containing brief, options, versioned assets, launch timestamp and audit entries. |

Audit entries contain a fictional actor, ISO timestamp, event title and action. One conditional write commits decisions and their log together. The snapshot keeps the prototype small. Starting a new campaign replaces the current plan and keeps its audit history. Saved changes survive reload. Unsaved input stays in the browser until submitted. New browsers get separate workspaces. This is demo role switching, not institutional authentication.

## Forecast assumptions

Each selected channel contributes floor(budget / cost per registration). Prices and response rates are fictional. All dollar amounts are whole USD. The goal is advisory. Exceeding the paid budget or selecting an unfunded channel blocks plan approval.

| Channel | Cost per registration | Rationale |
| --- | ---: | --- |
| Google Search | $32 | Active program research |
| LinkedIn | $48 | Higher initial share for professional audiences |
| Meta | $20 | Broader discovery |
| Retargeting | $16 | Returning visitors |
| YouTube | $40 | Optional awareness test |

The suggestion searches for the smallest single transfer that closes the gap, retaining 75% or more of the donor budget and limiting moves to $10,000. It checks only thresholds where the recipient gains a registration. This avoids shifting all spending to the cheapest channel. Actual campaigns would need reach caps, overlap estimates and observed conversion data.

Google copy is limited to 30 and 90 Unicode code points. Other limits are prototype choices. Promise checks use normalized English patterns and can miss paraphrases or flag disclaimers. The form preview includes an unchecked email opt-in. Dates use Eastern time. Launch is simulated.

## Deploy from GitHub

Use a Node web service with Node 24, build command `npm ci && npm run build` and start command `npm start`. The server reads PORT. For durable hosting, mount a writable persistent disk and set DATA_DIR to its mount path. Run one instance with SQLite. An ephemeral filesystem may reset the database during restarts. Leave the model key unset for an offline demo. Verify the deployed link from a private browser window.

## Next steps

Add institutional sign-in, separate immutable campaign versions and audit records, audience saturation limits and a reviewed policy test corpus. A conversational workflow could reuse these commands and explicitly confirm approvals. The optional chat panel is outside this build.

## AI assistance

OpenAI Codex assisted with interpreting the assignment, designing the UI and workflow, generating implementation code and tests, debugging, browser verification and documentation. The application uses local templates by default. Only fictional data is used.
