# EDMO 360 · Campaign planner

**Simarpal Singh** · [Try the public demo](https://edmo-campaign-studio.middleflint512.chatgpt.site) · [View a sample plan (PDF)](docs/sample-plan.pdf)

Can a university reach its registration goal without increasing ad spend? In the sample webinar, moving $120 from Google Search to retargeting takes the forecast from 145 to 150 registrations on a $4,000 budget. Marketing can review the reasoning, edit every draft and decide whether to simulate a launch.

Open the demo without signing in. Each browser profile gets a separate seven-day workspace at the fictional Connected University. Use fictional information only. The planner never buys ads, enrolls students or sends email.

![The Online MBA brief with a snowy campus preview, a 150-person goal and a $4,000 budget](docs/brief.jpg)

## A two-minute walkthrough

1. Select **Generate plan**. Compare **Registrations** and **Budget**, choose **Try this split**, then **Save allocation**. Confirm that the forecast reaches 150 at the original spend.
2. Choose **Approve plan & draft**. This locks the allocation and creates four ads, a shared landing page and a registration form.
3. Select **Landing page** and then **Register now**. Choose **Fill example** and **Test registration**. The preview accepts fictional `@example.edu` addresses and leaves the email opt-in unchecked. It stores no registration and has no effect on the forecast.
4. Approve each asset. Choose **Review launch**, then **Launch simulation** and **Confirm launch**. Open the audit log to see who approved each version.
5. Select **Start a new campaign**, then **Campaigns**. Search for “MBA” and open the locked launch. **Export plan PDF** downloads its budget, forecast, creative versions and decision log. You can also export a saved plan before launch.

| Compare the initial forecast | Try a fictional registration | Inspect a saved launch |
| --- | --- | --- |
| [![Channel budgets and suggested transfer](docs/plan.jpg)](docs/plan.jpg) | [![Student registration preview](docs/preview.jpg)](docs/preview.jpg) | [![Budget and approved assets in campaign history](docs/history.jpg)](docs/history.jpg) |

### Checks worth trying

- Before launching, save “Guaranteed admission” as the Google headline. Approval is blocked. Regenerate it and review the replacement. Removing the email consent field also blocks approval. The field is required. Opting in is optional.
- Edit an approved asset and save. Only that asset loses its approval. Reapprove the new version before launching.
- Open Maya Chen’s profile and choose **View as Admissions advisor**. Jordan Lee sees a restriction message. The API rejects campaign and history requests with HTTP 403 in this role. **Return to Marketing** restores the demo owner's access.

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

The public demo runs the React interface and TypeScript planner on a Cloudflare Worker with D1. This repository runs the same UI, rules, HTTP handler and SQL migrations in a Node.js server with local SQLite. Each deployment has its own database. Pushing to GitHub runs the repository checks and leaves the hosted demo unchanged.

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
- **app/StudentPreview.tsx** keeps example registration inputs in component state. It never posts a form. **app/CampaignHistory.tsx** lists launches eight at a time and loads one snapshot on demand. **domain/plan-pdf.ts** creates a PDF in the browser from that snapshot or the saved plan. Pending edits must be saved or discarded first.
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
| launches | id, workspace, revision, title, program, payload | Read-only launch snapshots, unique per workspace and revision. Titles and programs support search. |

Audit entries include a fictional actor, ISO timestamp, event title and action. A launch saves the current state, log and archive together in one transaction. The revision identifies each launch even when two campaigns have the same title. The workspace log spans campaigns. A launch snapshot and its PDF include only that campaign’s decisions.

Starting a new brief preserves previous launches. When upgrading an older database, the next reset archives any currently launched campaign. Campaigns overwritten before the archive existed cannot be reconstructed. Clearing cookies or letting the session expire removes access to the workspace. Session expiry does not delete stored data. Production use would require institutional sign-in, staff role assignments and a retention policy.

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

The repository includes 45 automated tests covering campaign rules, authorization, chat confirmations, stale revisions, history isolation, pagination and PDF output. The separate HTTP smoke test launches a sample campaign, restarts the server, starts a new campaign and restarts again to verify the archived copy.

On pushes and pull requests, [Planner checks](.github/workflows/ci.yml) uses the Node version from `.nvmrc`, installs locked dependencies, type-checks, builds and runs both test files and the smoke test. No provider credentials are needed. The **Run locally** section lists the same commands.

## Deploy from GitHub

Use a Node web service with Node 24, build command `npm ci && npm run build` and start command `npm start`. The server reads PORT. For durable hosting, mount a writable persistent disk and set DATA_DIR to its mount path. Run one instance with SQLite. An ephemeral filesystem may reset the database during restarts. Leave the model key unset for an offline demo. Verify the deployed link from a private browser window.

## Next steps

Retain each intermediate draft for side-by-side review, move the growing workspace audit log into its own table and add audience saturation limits. For chat, support more date formats, localization and guided clarification of ambiguous messages.

## AI assistance

OpenAI Codex assisted with requirements analysis, UI and backend implementation, the conversational planner, history, PDF export, tests, browser verification, debugging, deployment, CI setup and documentation. The development history includes Codex-authored commits. The example data is fictional. The planner runs with local templates by default.
