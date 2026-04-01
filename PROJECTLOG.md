# Project Log

## Week 1 [w/c 05/01/2026]

- Set up the initial backend skeleton for the project using Spring Boot and PostgreSQL.
- Created initial database tables for storing fixture-related data (V1 and V2 Flyway migrations).
- Added FixtureController and began wiring up the fixture service and repository logic.
- Started building the basic ingestion flow from the API-Football external API into the backend.

## Week 2 [w/c 12/01/2026]

- Implemented a bulk fixture sync service to import multiple fixtures efficiently with a single API call per date.
- Refactored and polished backend classes to support the new bulk sync workflow.
- Extended the database schema to store fixture statistics and fixture events.
- Added REST endpoints for events and stats, and fixed database issues discovered during testing.

## Week 3 [w/c 19/01/2026]

- Added the first version of the referee analysis endpoint, including the native SQL query that computes cards/match, fouls/match, and home vs away card splits per referee.
- Made fixture enrichment (events + stats) part of the default sync workflow via FixtureEnrichmentService, so every synced fixture automatically gets its events and team statistics fetched.
- Restructured parts of the database to better support referee-specific aggregated statistics.
- Fixed issues in the referee analysis SQL query discovered during testing.
- This week marked the transition from data ingestion only to usable analytical outputs.

## Week 4 [w/c 26/01/2026]

- Improved referee data quality by implementing RefereeService to split raw referee strings (e.g. "Anthony Taylor, England") into separate name and country fields, with a normalised referees table.
- Built a rough frontend prototype in React with Vite and TypeScript to interact with the backend API.
- Added Tailwind CSS for styling and improved the overall layout.
- Merged separate referee and referee stats pages into a single Referee Hub with a searchable sidebar and filterable stats table.
- The project became demonstrable end-to-end (backend + frontend) rather than API-only.

## Week 5 [w/c 02/02/2026]


## Week 6 [w/c 09/02/2026]

- Added date-range sync support so admins can sync multiple days (up to 90) in a single operation instead of one date at a time.
- Implemented rate-limit handling in ApiSportsClient with both proactive throttling (250ms minimum gap between requests) and reactive retry (429 detection, up to 5 retries).
- Added league and season filter dropdowns to the Referee League Table and Admin Dashboard.
- Added database storage for sync run history providing a full audit trail of who synced what, when, and whether it succeeded.
- Introduced session-based authentication using Spring Security with BCrypt password hashing, and locked admin pages behind role-based access control.

## Week 7 [w/c 16/02/2026]

- Added individual referee detail pages showing career overview stats, a filterable match history table, and a per-team breakdown table for identifying potential bias patterns.
- Added individual match detail pages with side by side stat comparisons and a chronological events timeline (goals, cards, subs, VAR decisions).
- Fixed a sorting highlight issue on the league table and restructured the frontend directory for cleaner organisation.
- Fixed the referee duplicates issue by adding a duplicate detection query (grouping by surname) and an admin merge feature that reassigns fixtures and deletes the duplicate record.
- Added fixture scores (home/away) to the match details page (V13 migration).
- Added detailed code comments across all backend service classes explaining design decisions, data flow, and system integration points.

## Week 8 [w/c 23/02/2026]

- Added comprehensive code comments across all remaining frontend files: 
- Fixed a validation bug on the Admin Dashboard where the date range error message displayed immediately on page load even when dates were valid, caused by the error condition checking for a missing league selection rather than an actual date problem.


