# RefBias — Football Refereeing Bias Analysis

Final year project analysing potential bias in professional football refereeing across Europe's top five leagues, using statistical methods (z-scores with Bayesian shrinkage) combined with user voting and discussion.

## For markers / examiners

This project ships with a pre-loaded database snapshot (`seed.sql`) containing real match data synced from the API-Football external service. You do **not** need an API key to evaluate the system - everything is browsable out of the box.

Simply run:

```bash
docker compose up --build
```

…and open http://localhost:5173. The seeded data covers 2022-2026 from the top 5 leagues.

If you want to trigger a live sync yourself to demonstrate that feature, you'd need a free API-Football key (see the "Running with Docker" section below), but this is optional.

### Pre-seeded accounts

The seed includes two demo accounts you can log in with:

| Username  | Password    | Role   |
|-----------|-------------|--------|
| `marker`  | `marker123` | USER   |
| `admin`   | `admin123`  | ADMIN  |

The `admin` account gives you access to the Admin dashboard and moderation tools.

## Running with Docker

This is the simplest way to get the whole stack running locally.

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Mac/Windows) or Docker Engine + Compose v2 (Linux)
- An API-Football API key from [dashboard.api-football.com](https://dashboard.api-football.com) (free tier works for small syncs but not required for marking if not desired)

### Setup

1. Clone the repository and `cd` into the project root.

2. Create a `.env` file in the project root with your API-Football key:
   ```bash
   cp .env.example .env
   # Then edit .env and replace the placeholder with your real key
   ```

3. Start the full stack:
   ```bash
   docker compose up --build
   ```

   The first run takes 3–5 minutes to download images and build.

4. Open the app at **http://localhost:5173**

### Services

| Service   | Port | Description                             |
|-----------|------|-----------------------------------------|
| frontend  | 5173 | React/Vite app served via nginx         |
| backend   | 8080 | Spring Boot REST API                    |
| db        | 5432 | PostgreSQL 16 (data persisted in volume)|

### Logging in

The data dump comes pre-loaded with two user accounts, one with admin access. The logins are:
admin / admin123
user / user123


### Stopping and cleaning up

```bash
docker compose down           # Stop containers
docker compose down -v        # Stop + wipe the database volume
```

## Running without Docker

If you prefer a local dev setup:

- **Backend**: install Java 17, PostgreSQL 16, then from `/backend` run `./mvnw spring-boot:run`
- **Frontend**: install Node 20, then from `/frontend` run `npm install && npm run dev`
- **Database**: see the original `backend/docker-compose.yml` for just the Postgres service

The Spring Boot app expects `APISPORTS_KEY` as an environment variable and a PostgreSQL instance at `localhost:5432` with database, user, and password all set to `refbias`.

## Tests

Unit tests for the bias index pipeline:

```bash
cd backend
mvn test -Dtest=RefereeAnalysisServiceTest
```

## Architecture

- `backend/` — Spring Boot 3 / Java 17 with Flyway migrations, JPA, Spring Security (session auth + BCrypt)
- `frontend/` — React 18 / TypeScript / Vite / Tailwind with React Query
- `docker-compose.yml` — full-stack orchestration with healthchecked DB dependency
