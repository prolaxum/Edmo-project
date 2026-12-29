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

## Planner chat

Open **Planner chat** from the heading. Try the sequence below in a fresh campaign. Each row can be typed into chat. Every proposed write has a confirmation button and a cancel option. A message alone never saves a change.

| Message | What to check |
| --- | --- |
| Plan a webinar for the Online MBA on Jan 14 with $4,000 | Review the inferred year, default 18:00 Eastern time, 150-person goal and audience. |
| At 5 pm | Confirm the refined brief to create a plan. |
| Optimize budget | Review the new channel amounts, then save. |
| Approve plan | Confirm the allocation before generating drafts. |
| Set Google headline to Guaranteed admission | Save the invalid draft, then ask to approve Google Search. The assistant explains the block. |
| Regenerate Google Search | Confirm the replacement, review the new copy and approve the asset separately. |
| Approve LinkedIn | Check the version and text before confirming. Repeat for each remaining asset. |
| Launch campaign | Review planned spending and confirm a simulated launch. |
| What went live? | Inspect the list of published versions. |

The offline parser understands a bounded set of English commands. It accepts month names, ISO dates, today or tomorrow. A date without a year defaults to this year or next year if its calendar day has passed. Check inferred fields before saving. The panel works from the last saved campaign and any pending chat brief. Form changes must be saved to appear in chat. Unsaved messages clear on reload.

Toggle **Registrations** and **Budget** on the chart to compare channels. Each view scales the longest bar to the largest selected value and prints exact amounts. The header theme control follows system preferences until a browser choice is saved.

## Winter theme

The **Snow** button in the header switches between a snowy campus at dusk and the original illustration. The winter view is on by default. It works in both light and dark modes. The browser remembers the setting separately from campaign data. A reduced-motion preference keeps the snow still, and decorative layers ignore pointer events.

## Architecture

```mermaid
flowchart TD
  Form[Planner form] -->|Command| API[Role and revision checks]
  Chat[Chat panel] -->|Message| Preview[Read-only interpretation]
  Preview -->|Proposed change| Confirm{Confirm change?}
  Confirm -->|Cancel| Discard[Discard proposal]
  Confirm -->|Confirm| API
  API --> Rules[Campaign transition and checks]
  Rules -->|Generate copy| Generator[Template or optional LLM]
  Rules -->|Save with audit entry| DB[(SQLite)]
```

- **app/page.tsx** renders the brief, forecast, asset editor and launch review. The browser shows early feedback. Only a successful server response updates saved state.
- **domain/assistant.ts** interprets a single request against the current saved state. **domain/brief-parser.ts** extracts brief fields. The **interpret** action in **domain/http.ts** requires a Marketing session and a matching revision before returning a proposal. It never writes the campaign. Confirming sends the standard planner command, which repeats authorization and validation.
- **domain/validation.ts** validates channel allocations and Eastern dates on client and server. It checks both Eastern offsets and rejects skipped and ambiguous daylight-saving times. A campaign that expires before launch must be rescheduled. Resetting it clears its approvals and drafts, retaining audit history.
- **domain/http.ts** resolves an opaque HttpOnly session, checks the role and loads the matching workspace. A request cannot specify a workspace or actor. A stale revision returns 409. The final update also checks Marketing access.
- **domain/planner.ts** validates commands using strict Zod schemas. It applies changes to a copy and adds audit entries before persistence. Clients cannot supply approval flags, estimates or costs. Launch checks every asset again and requires explicit confirmation.
- **domain/content.ts** contains channel assumptions, validation, a deterministic generator and an optional model adapter. The shared generator contract returns a headline and description. A form also has a consent field. Set OPENAI_API_KEY only in the server environment to opt into external generation. This enables model-generated copy and a fallback for brief extraction when offline parsing fails. That can send fictional event data and chat text to the provider. The model may return brief fields or copy only. The automated tests mock provider output. A live provider was not used for verification. Never put keys in files committed to Git.
- **server.mjs** serves the compiled client and adapts Node SQLite to the small D1-compatible query interface used by the handler. **tests/planner.test.mjs** exercises transitions, validation, roles, persistence and conflicting writes. **smoke.mjs** drives the running server through launch and a restart.

## Data model and trade-offs

| Table | Columns | Purpose |
| --- | --- | --- |
| sessions | token, workspace, role, expires | Seven-day demo access. A separate owner credential restores the demo role. |
| workspaces | id, revision, payload | One JSON snapshot containing brief, options, versioned assets, launch timestamp and audit entries. |

Audit entries contain a fictional actor, ISO timestamp, event title and action. One conditional write commits decisions and their log together. The snapshot keeps the prototype small. Starting a new campaign replaces the current plan and keeps its audit history. Saved changes survive reload. Unsaved input stays in the browser until submitted. New browsers get separate workspaces. The demo owner controls role switching. Production deployment would need institutional identity and staff role assignments.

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

## Verification and CI

The repository includes 40 Node tests and a separate HTTP smoke test. The GitHub Actions workflow in `.github/workflows/ci.yml` uses the Node version from `.nvmrc`. On pushes and pull requests it installs locked dependencies, type-checks and builds the app, runs both test files, starts a temporary server, launches a campaign and verifies that its saved state survives a server restart. It uses no provider credentials. The same commands are listed under **Run locally**.

## Deploy from GitHub

Use a Node web service with Node 24, build command `npm ci && npm run build` and start command `npm start`. The server reads PORT. For durable hosting, mount a writable persistent disk and set DATA_DIR to its mount path. Run one instance with SQLite. An ephemeral filesystem may reset the database during restarts. Leave the model key unset for an offline demo. Verify the deployed link from a private browser window.

## Next steps

Add institutional sign-in, separate immutable campaign versions and audit records, audience saturation limits and a reviewed policy test corpus. For chat, support more date formats, localization and a guided way to clarify ambiguous messages.

## AI assistance

OpenAI Codex was used for requirements analysis, implementation of the UI and backend, the conversational planner, automated tests, browser checks, debugging, CI setup and documentation. The development history includes Codex-authored changes. The application uses local templates by default. Only fictional data is used.
