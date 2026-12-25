# Food Organizer

Shared recipes, meal planning, and a shopping list for your household.

[Use the app](https://food.13bytes.de/)

The landing page uses a locally hosted [pesto pasta photo from Unsplash](https://images.unsplash.com/photo-1473093295043-cdd812d0e601). The example list is interactive and does not save data.

## Development

Use Node.js 24 LTS, npm, MySQL 8.4, and Redis 7. The Prisma schema uses the MySQL connector; SQLite is not supported by these migrations.

1. Copy `.env.example` to `.env` and configure a dedicated local MySQL database, Redis, Clerk development application, and Vercel Blob token. SMS credentials are optional.
2. Run `npm ci` (this also generates the Prisma client).
3. Run `npm run db:deploy` against your local database.
4. Run `npm run dev` and open `http://localhost:3000`.

Clerk identifies the signed-in user. Navigation and tenant APIs check household membership in MySQL. A custom Clerk session claim is optional.

### Households and shared meals

Use the household selector in the header to switch or manage households. A star marks the default. Creating or joining a second household leaves the default unchanged. To change it, switch to the new household and choose **Manage households** and **Make this my default**.

New recipes start with your default household selected. Choose the current household under **Saved in** to save there instead. Duplicates still go to the default household. Select other households in the editor or use **Share recipe** on the recipe page. Everyone in the receiving household can plan the recipe. A planned meal keeps its own copy when the recipe changes or sharing ends.

When planning a shared recipe, choose **Add to household ingredients** or **Shopping list only** for each missing ingredient. The latter creates a one-off entry that follows the meal date and servings. Undo purchases before replacing or deleting a meal.

See [the household design and migration notes](docs/multiple-households.md) for ownership, permissions and deployment details.


To explore recipes, meals, ingredients and shopping without an account, run `npm run preview:ui` and open [the local fixture](http://127.0.0.1:4173). The fixture uses sample data that resets on reload.

Never point development or test commands at a production database.

## Checks

- `npm run check`: lint source, check TypeScript, and run regression tests. These checks do not require production credentials.
- `npm test`: run tests once; `npm run test:watch`: rerun during development.
- `npm run audit:production`: check installed production dependencies for high/critical advisories.
- `npm run build`: create the production build with the service configuration from `.env`.
- `npm run preview:ui`: review real UI components with resettable sample data and simulated save failures at `http://127.0.0.1:4173/`. See `tests/preview/README.md`; this fixture preview does not connect to your household or test real authentication.

GitHub Actions runs the checks, production dependency audit, and a production compilation on pull requests and pushes to `main`, using Node.js 24 and isolated MySQL and Redis services. The build uses dummy Clerk/Blob/cron values and makes no authenticated service requests. Configure the `checks` job as a required check in repository branch protection. Dependabot proposes npm, Docker, and Actions updates. Enable GitHub dependency alerts in repository settings as well; these settings cannot be enabled by adding a workflow file alone.

The database integration suite requires an explicit `TEST_DATABASE_URL` on a local MySQL server, with a database name ending in `_test`, distinct from `DATABASE_URL`. It skips visibly when that variable is absent and never falls back to the application database. On a fresh database it applies the legacy migrations, seeds duplicate legacy categories/likes/purchases, and applies the new migration before exercising actual tRPC callers. Reusing an existing test database skips only the legacy-upgrade fixture; the API tests still run. Test cleanup removes only households created by that run.

Redis integration tests require `TEST_REDIS_URL` pointing to a separate local Redis endpoint with `/15`, for example `redis://127.0.0.1:63317/15`. They use unique test channels, close only their own connections, and never clear Redis data. Pub/Sub crosses database numbers, so `/15` alone does not isolate an application Redis instance. These tests explicitly skip without the variable.

A release still needs a configured preview build and authenticated smoke checks for sign-in, recipe rendering, image upload, meal planning, and two-client shopping synchronization. Unit tests do not replace these checks.

## Database changes

- `npm run db:migration -- --name <description>`: create a migration against a development database.
- `npm run db:deploy`: apply committed migrations.
- `npm run db:generate`: regenerate the client after schema edits.

Back up a database and verify restoration to a separate database before applying a migration that changes existing data. Review migration SQL before release. The Vercel build script applies migrations before building the app; a failed build does not roll back those migrations.

## Docker Compose

The Compose stack runs MySQL and Redis on its internal network, applies migrations with a separate one-shot image, and starts the standalone Next.js server only when migrations succeed and Redis is healthy. Only port 3000 is published; Prisma Studio and database ports are not exposed.

Set the application variables in `.env`, then add:

```dotenv
MYSQL_PASSWORD=<choose-a-local-database-password>
MYSQL_ROOT_PASSWORD=<choose-a-different-root-password>
DOCKER_DATABASE_URL=mysql://foodorganizer:<URL-encoded-MYSQL_PASSWORD>@mysql:3306/foodorganizer
```

`DOCKER_DATABASE_URL` must match the MySQL service password. Percent-encode special characters in its password. The normal `DATABASE_URL` can continue pointing at your development database; Compose overrides it for its app and migration services.

```sh
docker compose up --build -d
docker compose logs migrate foodorganizer
```

The Clerk publishable key and public redirect URLs are included at build time. Rebuild the image when changing them. Configure your Clerk application for the hostname you serve. Secrets and local dependencies are excluded from the Docker build context.

Named volumes preserve MySQL and Redis data across restarts. `docker compose down` keeps them; removing volumes destroys the stored data. Keep tested backups outside the container host. Terminate HTTPS at a reverse proxy when serving outside your machine.

For a deployment without Compose, build the `migrate` target and run it with `DATABASE_URL` first, then deploy the `runner` target with the required application environment. The runner deliberately contains no migration CLI and never downloads packages at startup.

## Disposable Docker tests

Use a separate Compose project with the checked-in dummy configuration. This does not load your `.env`; it creates its own MySQL/Redis volumes and binds only to loopback. Use a new project name (and free ports) when an existing test project must be preserved. Requires Compose with `!override` support (verified with Compose 5.4.0).

```sh
docker compose -p foodorganizer-test --env-file tests/docker/test.env -f docker-compose.yml -f tests/docker/compose.yml up --build -d
docker compose -p foodorganizer-test --env-file tests/docker/test.env -f docker-compose.yml -f tests/docker/compose.yml --profile checks run --build --rm test
```

The test image runs lint, TypeScript and the full suite in Linux, including fresh MySQL migrations and real Redis event isolation/reconnection. MySQL initializes a separate `foodorganizer_test` database. The app uses another database in the disposable stack; reusing test volumes skips the already-completed legacy migration fixture.

The test app is available at `http://127.0.0.1:63318`; MySQL and Redis use loopback ports 63316 and 63317. The Clerk key is deliberately fake, so this supports startup/public-route checks, not real sign-in. Do not use fixture credentials for a deployment.

When finished, the following removes only this named test project's containers, network and disposable data volumes:

```sh
docker compose -p foodorganizer-test --env-file tests/docker/test.env -f docker-compose.yml -f tests/docker/compose.yml down --volumes
```

## Architecture

Next.js App Router, React 19, tRPC 11, Prisma 6/MySQL, Clerk, Redis Pub/Sub, Tailwind/DaisyUI, and Vercel Blob. Household membership is the tenant boundary. Server queries and relationships must be scoped to the authenticated household.

The checked-in framework baseline uses the patched Next.js 15.5 maintenance line and matching ESLint configuration. See the [August 2026 Next.js security release](https://nextjs.org/blog/august-2026-security-release) and [Node.js support schedule](https://nodejs.org/en/about/previous-releases). Review security advisories before each release, keep lockfile updates reviewed, and verify the deployed version separately from this checkout.

Two scoped npm overrides close remaining transitive advisories: Next.js uses the compatible patched PostCSS 8.5 line, and Prisma's configuration loader uses deepmerge-ts 8. Prisma uses its `deepmerge` export to combine trusted local configuration; this project has no custom Prisma configuration or Map-based merge inputs. The latter is a major transitive override: Prisma client generation, schema validation, config loading, and schema-to-SQL diff generation were checked. Recheck this override if adding `prisma.config.ts`, and remove both overrides when upstream dependencies adopt the patched versions.
