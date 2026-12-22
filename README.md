# Strata — Applied Programming Academy

A complete, monochrome learning platform starter with a 150-level curriculum, a 12-lesson beginner path, four language tracks, a local code workbench, a built-in learning companion, a capped virtual-coin shop, learner notes, and Supabase-backed progress.

The project is intentionally built with native browser APIs and plain JavaScript. It has **no runtime framework, third-party UI package, web font, external image, or remote asset dependency**.

## What is included

- **150 academy levels** arranged as 15 chapters with 10 levels per chapter. Each lesson has a learning objective, mental model, hint, applied challenge, language example, and concept check.
- **12 beginner lessons** for learners starting from zero, each with a practical task, editable example, local preview, hint, and concept check.
- **Four tracks:** Python, JavaScript, Rust, and SQL. The selected track updates the lesson examples and is saved to the learner profile.
- **Practice workbench:** JavaScript runs in a short-lived browser Worker with a time limit. Python, Rust, and SQL have intentionally limited teaching previews for selected examples; they are not full compilers or database engines. No user code is sent to the server.
- **Strata Guide:** a built-in, rule-based companion that gives contextual hints and common debugging explanations. It does not call an external AI service.
- **Strata Coins:** learners earn fixed rewards from completed lessons. Wallet balances are capped at 5,000. Database triggers enforce sequential completion and fixed shop prices.
- **Learning shop:** Concept lens, Trace cards, Recall deck, Quiet workspace, Field notes, and Chapter atlas. Each unlocked tool has an active feature in the interface.
- **Progress record:** completed levels, beginner lessons, practice streak, activity dots, milestones, wallet balance, inventory, and saved notes.
- **Parallax and WebGL hero:** one GL_POINTS surface with a reduced-motion/static fallback, visibility-aware rendering, a mobile grid, pointer wake, and scroll camera movement.
- **Cloudflare Worker API:** public Supabase configuration, health status, and the Strata Guide endpoint.
- **Supabase schema and RLS:** private trigger functions handle rewards and purchases. The browser never receives a service-role key.

## Project map

```text
strata-platform/
├── public/
│   ├── index.html
│   ├── styles.css
│   ├── _headers
│   ├── favicon.svg
│   └── js/
│       ├── app.js
│       ├── curriculum.js
│       └── monochrome-wave.js
├── worker/
│   └── index.js
├── supabase/
│   ├── migrations/
│   │   └── 20261222000000_strata.sql
│   └── tests/
│       └── strata_rls.test.sql
│   # `supabase init` adds the local config.jsonc when you need the CLI stack
├── tests/
│   ├── curriculum.test.js
│   ├── platform.test.js
│   └── worker.test.js
├── .github/workflows/
│   ├── test.yml
│   └── deploy.yml
├── .dev.vars.example
├── wrangler.toml
└── package.json
```

## 1. Run locally

Requirements: Node.js 20 or newer, Git, and a Supabase project (optional for the local preview).

```bash
# Enter the project directory
cd strata-platform

# Copy the local Worker variables file
cp .dev.vars.example .dev.vars
```

Edit `.dev.vars` and add your Supabase project URL and publishable key (or legacy anon key):

```dotenv
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

Start the local Cloudflare Worker:

```bash
npx wrangler dev
```

Open the local URL Wrangler prints (normally `http://localhost:8787`). The academy and lesson preview work without Supabase; in that mode, progress is saved only in the current browser's local storage.

## 2. Configure Supabase

1. Create a Supabase project.
2. Open **SQL Editor** in the Supabase Dashboard.
3. Run the complete migration at `supabase/migrations/20261222000000_strata.sql`.
4. In **Authentication → URL Configuration**, set the Site URL to your deployed Worker URL. Add your local development URL (for example `http://localhost:8787/**`) and deployed URL to the allowed redirect URLs.
5. Choose the email-confirmation behavior you want under **Authentication → Providers → Email**. When confirmation is enabled, learners must confirm their email and then sign in.

The migration creates profiles and wallets when a new Auth user is created. It also creates learner progress, beginner progress, inventory, coin-event, and notes tables.

### Database security model

- RLS is enabled on every exposed learner table.
- A learner can read only their own profile, progress, wallet, inventory, coin events, and notes.
- The browser can insert only its own next sequential lesson, next beginner lesson, or an inventory item. It cannot update wallet balances or edit earned coin events.
- Trigger functions live in the non-exposed `private` schema. They use a pinned empty `search_path`, check the authenticated user, validate sequence, cap the wallet at 5,000, and enforce fixed shop prices.
- The client uses the Supabase publishable key with the signed-in user's access token. **Never place a Supabase service-role key in the browser or in `public/`.** This project does not need a service-role key.

### Optional local database test

The included pgTAP test runs against a **local** Supabase database. Install the current Supabase CLI, then initialize the local configuration (the current CLI creates `supabase/config.jsonc` alongside the existing migrations):

```bash
supabase init
supabase start
supabase test db
supabase stop
```

The first command creates the local CLI configuration; it does not replace the migration or test files already in this repository. `supabase test db` checks that RLS is enabled and that authenticated browser clients do not receive sensitive write privileges. It does not test a hosted project unless you explicitly configure a remote test target.

## 3. Deploy to Cloudflare Workers

The project uses Cloudflare Workers Static Assets. `wrangler.toml` points to `public/` and routes `/api/*` through `worker/index.js`; the rest of the site is served as static assets.

1. Create or sign in to a Cloudflare account.
2. From the project directory, authenticate Wrangler:

   ```bash
   npx wrangler login
   ```

3. Set the Worker runtime variables as secrets:

   ```bash
   npx wrangler secret put SUPABASE_URL
   npx wrangler secret put SUPABASE_PUBLISHABLE_KEY
   ```

   Enter your own project URL and publishable key when prompted. A legacy Supabase anon key is accepted under `SUPABASE_ANON_KEY` as well.

4. Deploy:

   ```bash
   npx wrangler deploy
   ```

5. Open the Worker URL shown by Wrangler and test sign-up/sign-in, lesson completion, the wallet, and a shop purchase.

The Worker `/api/config` endpoint exposes only the Supabase URL and publishable/anon key needed by the browser. It never returns a service-role secret. `/api/health` reports whether Supabase variables are configured.

### Cloudflare dashboard alternative

You can create a Worker, connect this GitHub repository, and set the build/deploy configuration to use `wrangler.toml`. Ensure the repository root is the project root and configure `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as Worker secrets in the Worker settings. If you use the included GitHub Actions deployment workflow instead, add the two Cloudflare GitHub secrets described below.

## 4. Publish the repository on GitHub

Create an empty GitHub repository, then run:

```bash
git init
git add .
git commit -m "Build Strata learning academy"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/YOUR_REPOSITORY.git
git push -u origin main
```

Do not commit `.dev.vars` or any real credentials. `.gitignore` already excludes it.

### Optional GitHub Actions deployment

The included `.github/workflows/test.yml` runs syntax checks and the Node test suite on pushes and pull requests.

The included `.github/workflows/deploy.yml` deploys the Worker after a push to `main` using `cloudflare/wrangler-action@v4` and Wrangler v4. To use it, add these repository secrets in **Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_API_TOKEN` — a Cloudflare API token with permission to deploy Workers.
- `CLOUDFLARE_ACCOUNT_ID` — your Cloudflare account ID.

Keep the Supabase values in Cloudflare Worker secrets; the workflow does not need them.

## 5. Checks

```bash
npm run check
npm test
```

No dependency installation is needed for these checks. `npx wrangler` is used only for local Worker development and deployment tooling.

## Important implementation notes

- **Preview versus synced account:** before Supabase is configured, the app uses local storage. A local preview account is not synced to other devices. Signing in after the migration is applied enables remote persistence.
- **Code execution:** JavaScript uses a separate browser Worker and is terminated after 1.5 seconds. The Python, Rust, and SQL examples use a small teaching preview for a limited set of constructs. They are clearly labelled in the workbench and must not be treated as language compilers or production execution environments.
- **Guide companion:** the current Guide is deterministic and rule-based. No code or learner question is sent to an external AI provider.
- **Coins:** completion rewards are fixed by database triggers and the wallet is capped. The lesson editor's client-side score does not determine the reward amount.
- **Auth storage:** the lightweight browser client stores the Supabase session in local storage to support reloads. For a higher-assurance production deployment, consider moving session management to an HttpOnly-cookie backend.
- **Email delivery:** Supabase email confirmation requires email settings/provider configuration in the Supabase project.
- **No external front-end assets:** all visual rendering, including the hero wave, is generated by the local CSS and WebGL code in this repository.

## Current readiness

The repository is fully scaffolded for local preview and Cloudflare Worker deployment, and includes the Supabase migration and RLS checks. A live deployment still requires your own GitHub repository, Cloudflare account, Supabase project, secrets, and email-provider settings. Those account-specific services cannot be activated from this source archive alone.
