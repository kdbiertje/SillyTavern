# SillyTavern project guide

## Project overview

SillyTavern is a server-backed browser application for chatting with large language models and managing characters, chats, presets, world information, personas, extensions, and related media. This checkout is version **1.19.0**, is licensed under **AGPL-3.0**, and identifies itself as a mobile-oriented version in `README.md`. It is still a Node.js web application, not a native mobile application; mobile support includes responsive CSS, a web app manifest, and standalone-display handling.

The same Node.js process serves the frontend, exposes the REST API, persists user data, and makes requests to configured AI and media providers. There is no separate frontend development server or external application database.

## Technology stack

- **Runtime:** Node.js 20 or newer (`package.json` engines), using ECMAScript modules (`"type": "module"`).
- **Server:** Express 4, HTTP or HTTPS, cookie sessions, CSRF protection, Multer uploads, and YAML configuration.
- **Browser:** Plain JavaScript ES modules, a large static HTML UI, jQuery and other vendored browser libraries, Handlebars templates, and DOMPurify sanitization. There is no React/Vue/Angular application and no TypeScript build.
- **Bundling:** Webpack 5 bundles only the shared library entry point `public/lib.js`. Most application modules are served directly without transpilation.
- **Persistence:** Files under the configured data root, with `node-persist` for account/storage metadata, JSON and JSONL user files, per-user secrets, and file-based caches/backups.
- **AI and media integrations:** Chat/text completion providers, tokenizers, embeddings/vector storage, image generation and processing, speech, translation, search, and optional local transformer models.

## Repository layout

### Server and startup

- `server.js` is the main executable. It parses CLI arguments, sets `globalThis.DATA_ROOT` and `globalThis.COMMAND_LINE_ARGS`, changes to the server directory, and imports `src/server-main.js`.
- `src/server-main.js` builds the Express application, installs middleware, serves static/public resources, and runs startup, migration, plugin, cache, and shutdown tasks.
- `src/server-startup.js` mounts the private API routers, redirects legacy endpoint names, and starts HTTP/HTTPS listeners.
- `src/command-line.js` merges CLI arguments with YAML configuration. `src/config-init.js` creates, updates, and migrates configuration files. `src/util.js` contains configuration access and shared server utilities.
- `src/users.js` implements accounts, sessions/user context, per-user directory resolution, and legacy data migration. `src/constants.js` defines the user directory template and shared constants.
- `src/endpoints/` contains feature routers for characters, chats, groups, world info, settings, presets, files, secrets, backups, users, extensions, images, speech, search, and other APIs.
- `src/endpoints/backends/` contains text/chat completion and provider backends. Other provider-specific routers live directly under `src/endpoints/`.
- `src/middleware/` contains authentication, IP/host allowlisting, CSRF-adjacent request handling support, access logging, upload patches, user CSS, cache busting, CORS proxying, filename validation, and Webpack serving.
- `src/vectors/` contains embedding providers and vector backends. `src/tokenizers/` contains bundled tokenizer model assets; tokenizer HTTP endpoints are in `src/endpoints/tokenizers.js`.
- `src/character-card-parser.js`, `src/byaf.js`, `src/charx.js`, `src/png/`, and `src/validator/` support character-card formats and metadata. `src/jimp.js` configures image processing.
- `src/git/client.js` abstracts system Git and the integrated `isomorphic-git` backend used for extension/plugin operations.
- `src/plugin-loader.js` loads optional server plugins. `plugins.js` is their install/update CLI.

### Browser application

- `public/index.html` is the main, large HTML shell. It loads vendored scripts from `public/lib/` and then loads `public/script.js` as a module. `public/login.html` is the login page.
- `public/script.js` is the central client module. It owns or coordinates chat state, generation, characters, settings, UI initialization, and many exported live bindings. Its `firstLoadInit()` obtains the CSRF token and initializes the feature modules.
- `public/scripts/` contains feature modules: provider settings, chats, groups, world info, personas, presets, tokenizers, secrets, tags, popups, templates, internationalization, and utilities. Notable subsystems include `slash-commands/`, `macros/`, and `autocomplete/`.
- `public/scripts/events.js` defines the application event names and shared `eventSource`. `public/scripts/st-context.js` exposes the extension-facing context; `public/script.js` also publishes `globalThis.SillyTavern` with `getContext()` and shared libraries.
- `public/scripts/extensions/` contains built-in browser extensions. Each loadable extension has a `manifest.json` describing entries such as `js`, `css`, `loading_order`, requirements, and hooks. Third-party extensions use the ignored `third-party/` location or per-user extension directories.
- `public/scripts/templates/` and extension HTML files contain Handlebars templates. `public/scripts/templates.js` loads, sanitizes, and localizes them.
- `public/lib.js` is the source entry for the Webpack shared-library bundle. It exports libraries for module consumers and installs selected legacy globals. `public/lib/` is separate: it contains vendored static browser scripts.
- `public/style.css`, `public/css/`, `public/img/`, `public/sounds/`, `public/webfonts/`, and `public/locales/` contain static assets. `public/css/mobile-styles.css` and `public/css/desktop-styles.css` contain viewport-specific styling; `public/manifest.json` describes standalone web-app presentation.

### Defaults, runtime data, and plugins

- `default/config.yaml` is the documented configuration template and source of default values. The root `config.yaml` is the local, ignored instance configuration.
- `default/content/` contains seeded settings, presets, characters, sprites, backgrounds, themes, workflows, styles, and error pages. `default/content/index.json` registers these files and their content types. `src/endpoints/content-manager.js` combines this index with optional local scaffold content and seeds missing files.
- `data/` is the default runtime data root and is ignored. `data/_storage/` holds `node-persist` metadata, while `data/<user-handle>/` holds that user's settings, chats, characters, presets, media, vectors, secrets, and backups. Shared caches, uploads, error pages, logs, and Webpack output also live below the data root.
- `backups/` is retained for historical migration purposes. Current per-user backups are under `data/<user-handle>/backups/`, as documented in `backups/!README.md`.
- `plugins/` contains optional server-side plugins. Its own `package.json` sets CommonJS as the default for plugin `.js` files, even though the main application is ESM; `.mjs` is used for ES-module plugins.

## Runtime architecture and request flow

1. `server.js` resolves standalone or global configuration, creates the data root if needed, and initializes configuration defaults/migrations.
2. `src/server-main.js` installs security and parsing middleware, user sessions, static file serving, the public user API, and then the login requirement and private APIs.
3. Startup initializes user storage and directories, performs migrations and security checks, seeds default content, verifies caches, initializes settings/statistics, loads server plugins, and configures outbound request filtering/proxying.
4. Before listening, the server runs Webpack through `src/middleware/webpack-serve.js`. The generated `lib.js` is served from a version-specific directory under `DATA_ROOT/_webpack`; do not edit that generated output.
5. The browser loads the static HTML and vendored globals, then the native module graph rooted at `public/script.js`. Client API requests normally include `X-CSRF-Token` from `getRequestHeaders()`.
6. Private endpoint modules use the authenticated request's user profile and directories. AI requests are sent from the server to the configured external or local provider, so provider credentials need not be embedded in frontend source.

Server plugins, when enabled, export `info` and `init(router)`, may export `exit()`, and receive routes under `/api/plugins/<plugin-id>`. Only install plugins and browser extensions from trusted sources: they execute code with substantial application or server privileges.

## Install, run, and build

Install locked dependencies with:

```bash
npm ci
```

The `.npmrc` disables dependency install scripts and sets a seven-day minimum package release age. Keep `package.json` and `package-lock.json` synchronized when dependencies change.

Common commands defined by the repository are:

```bash
npm start                         # node server.js
npm run debug                     # start with the Node inspector
npm run start:global              # use env-paths global config/data locations
npm run start:no-csrf             # disable CSRF; debugging only, unsafe for normal use
npm run init                      # create/add missing config values; does not start the app
npm run lint                      # run ESLint against first-party JavaScript
npm run plugins:update            # update installed server plugin repositories
npm run plugins:install -- <url>  # clone a server plugin from a Git URL
./start.sh                        # production launcher
```

`start.sh` sets `NODE_ENV=production`, conditionally installs production dependencies when `node_modules` or its recorded lockfile hash is stale, and executes `node server.js`. It forwards additional arguments to the server.

The tracked default configuration uses port **8000**, but the ignored local `config.yaml` and CLI arguments can override it. CLI options include `--port`, `--listen`, `--dataRoot`, `--configPath`, `--browserLaunchEnabled`, protocol/address settings, SSL settings, and outbound proxy settings. For example, a local launch that does not open a browser or listen beyond loopback is:

```bash
npm start -- --listen=false --browserLaunchEnabled=false
```

There is **no `npm run build` script** and no watch-mode script. Webpack compiles `public/lib.js` automatically during server startup. Restart the server after changing server code or the shared-library entry; other browser source and asset changes are served directly. There is no production `dist/` build to commit.

## Configuration conventions

- Make documented default configuration changes in `default/config.yaml`, not just in the ignored root `config.yaml`. Startup's `addMissingConfigValues()` fills newly introduced keys into existing configuration files. Add a migration to `src/config-init.js` when renaming or changing the meaning of an existing key.
- Read settings with `getConfigValue(key, default, optionalTypeConverter)` rather than introducing a second configuration path. Configuration is cached and many modules read it at module initialization, so changes generally require a restart.
- Every configuration key can be overridden with `SILLYTAVERN_` plus the uppercase key with dots replaced by underscores. For example, `extensions.models.speechToText` maps to `SILLYTAVERN_EXTENSIONS_MODELS_SPEECHTOTEXT`. Object/array environment values are parsed as JSON when the supplied default is an object.
- Standalone mode defaults to `./config.yaml` and `./data`. Global mode uses the platform locations returned by `env-paths`; `--configPath` and `--dataRoot` are ignored in global mode. `src/server-global.js` and the package's `sillytavern` bin force global mode.
- When adding tracked default content, add the file below `default/content/` and register its filename and correct type in `default/content/index.json`. Content seeding avoids overwriting existing user files.

## Code style and change conventions

- Match the surrounding file. JavaScript generally uses four-space indentation, semicolons, single-quoted strings, and trailing commas in multiline structures. Server built-ins are commonly imported with the `node:` prefix.
- Use explicit `.js` extensions in relative ESM imports. Module filenames are often kebab-case, while class-oriented files and classes may use PascalCase. Existing client APIs also contain legacy snake_case names; preserve public compatibility rather than renaming them incidentally.
- Use JSDoc for types and contracts (`@typedef`, `@param`, `@returns`, `@type`, and `import(...)` types). There is no TypeScript compiler or configured formatter. Run JavaScript through `npm run lint`; some files contain targeted TypeScript/ESLint suppression comments.
- The client mixes native modules with jQuery, browser globals, mutable exported state, and legacy patterns. Make focused changes and avoid unrelated modernization or formatting of the large legacy files.
- For a private server API, follow the existing `express.Router()` modules in `src/endpoints/` and mount the router in `setupPrivateEndpoints()` in `src/server-startup.js`. Routes mounted there run after `requireLoginMiddleware`. Public routes require an explicit security review and a deliberate location before that middleware.
- Use `request.user.directories` for per-user files instead of reconstructing paths from untrusted handles. Existing endpoints use atomic writes, filename sanitization/validation, and parent-path containment checks; retain those patterns for file mutations.
- Browser API calls should use `getRequestHeaders()` or the existing request helpers so CSRF behavior is preserved. Use `eventSource`/`event_types` for application events and `SillyTavern.getContext()` for extension integration instead of duplicating global state.
- New visible UI text should follow the existing localization mechanisms: `data-i18n` in HTML and the tagged `t` template or `translate()` in JavaScript. Use the existing template rendering path so sanitization and localization are not skipped.
- To expose another shared browser dependency, update the imports/exports in `public/lib.js`; the next server startup rebuilds it. New extensions are encouraged to import libraries directly from `lib.js`, while `initLibraryShims()` maintains selected legacy globals.
- Browser extensions are dynamically loaded from their manifest's JS/CSS entries. Server plugins have a different API and module system; do not conflate the two extension mechanisms.

## Testing and validation

This checkout has **no automated test files, `test` script, test runner dependency, CI workflow, or configured formatter**. ESLint 9 is configured in `eslint.config.js`. Do not assume that `npm test` or a hidden build command exists.

For code changes, use the available checks appropriate to the scope:

```bash
node --check path/to/changed-file.js
npm run lint
npm start -- --listen=false --browserLaunchEnabled=false
```

- Syntax-check every changed JavaScript file where practical.
- Smoke-test the actual server and browser flow, not just imports. Confirm startup/Webpack compilation, page load, browser console errors, and the relevant API request/response.
- Startup can migrate configuration, move/seed data, clean temporary uploads, update plugins, and write caches. For behavioral testing, use a separate `--configPath` and `--dataRoot` plus a non-production port rather than modifying the real user data.
- For API changes, test authentication, CSRF headers, authorization/admin checks, and multi-user file isolation as applicable. For UI changes, test relevant desktop and mobile viewport/interaction behavior. For generation changes, exercise both streaming and non-streaming paths when the affected provider supports them.
- Do not add generated Webpack output, runtime logs, test data, credentials, or user content to source control.

## Security and data safety

- Treat root `config.yaml`, `data/`, `backups/`, `plugins/`, `certs/`, per-user `secrets.json`, cookie secrets, logs, chats, and uploaded files as sensitive local/runtime material. Several are already covered by `.gitignore`; never copy real credentials or private user content into commits or documentation.
- Keep the middleware security model intact: IP and host allowlisting, optional basic authentication, account login, cookie sessions, CSRF validation, rate limits, and admin checks. `npm run start:no-csrf` and `securityOverride` weaken protection and must not be normal development defaults.
- Helmet is enabled, but its content security policy is explicitly disabled in `src/server-main.js`. Continue using DOMPurify, safe DOM APIs, and template sanitization for untrusted or model-generated HTML.
- Network listening requires careful configuration of allowlists, authentication/accounts, and optionally HTTPS. Forwarded IP headers and SSO trusted proxies must only be enabled for correctly configured trusted reverse proxies.
- Outbound requests to untrusted, user-supplied URLs need SSRF protection. Use `getUntrustedRequestAgent()` from `src/private-request-filter.js` where appropriate; global private-address filtering is configurable and cannot be assumed enabled. Respect the configured import-domain allowlist for content downloads.
- API keys are managed by `src/endpoints/secrets.js` and stored per user. Do not log secret values or expose them through new endpoints; `allowKeysExposure` is an explicit, unsafe-by-default exception.
- Preserve backup and atomic-write behavior when modifying chat/settings persistence. Test migrations against copies or isolated data roots, never against the only copy of user data.

## Deployment and operations

`./start.sh` is the only production launcher included at the repository root. Deployment is a persistent Node.js process serving HTTP/HTTPS directly or behind a correctly configured reverse proxy. Ensure the configured data root remains writable and is included in backups. Optional `heartbeatInterval` writes a heartbeat file for external health checks.

Global installation/execution is supported through `src/server-global.js` and `npm run start:global`. Server plugin and browser extension updates may use system Git or the integrated Git backend according to `git.backend`; automatic updates are controlled separately by their configuration settings.

No Dockerfile, Compose file, process-manager configuration, CI pipeline, or project-specific release procedure is present in this checkout. Do not invent deployment or release steps beyond the launchers and configuration described above.

The upstream documentation linked by the project is <https://docs.sillytavern.app/>. The local `README.md` is intentionally minimal; the source files and `default/config.yaml` comments are the primary in-repository references.
