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


## Week 5 [w/c 09/02/2026]

- Added date-range sync support so admins can sync multiple days (up to 90) in a single operation instead of one date at a time.
- Implemented rate-limit handling in ApiSportsClient with both proactive throttling (250ms minimum gap between requests) and reactive retry (429 detection, up to 5 retries).
- Added league and season filter dropdowns to the Referee League Table and Admin Dashboard.
- Added database storage for sync run history providing a full audit trail of who synced what, when, and whether it succeeded.
- Introduced session-based authentication using Spring Security with BCrypt password hashing, and locked admin pages behind role-based access control.

## Week 6 [w/c 16/02/2026]

- Added individual referee detail pages showing career overview stats, a filterable match history table, and a per-team breakdown table for identifying potential bias patterns.
- Added individual match detail pages with side by side stat comparisons and a chronological events timeline (goals, cards, subs, VAR decisions).
- Fixed a sorting highlight issue on the league table and restructured the frontend directory for cleaner organisation.
- Fixed the referee duplicates issue by adding a duplicate detection query (grouping by surname) and an admin merge feature that reassigns fixtures and deletes the duplicate record.
- Added fixture scores (home/away) to the match details page (V13 migration).
- Added detailed code comments across all backend service classes explaining design decisions, data flow, and system integration points.

## Week 7 [w/c 23/02/2026]

- Added comprehensive code comments across all remaining frontend files: 
- Fixed a validation bug on the Admin Dashboard where the date range error message displayed immediately on page load even when dates were valid, caused by the error condition checking for a missing league selection rather than an actual date problem.

## Week 8 [w/c 23/03/2026]
- Implemented the voting and discussion system for controversial decisions (Objective 5 from the interim report).
- Built the full backend stack in a new incident package: IncidentEntity, VoteEntity, CommentEntity, three repositories, IncidentService, and IncidentController exposing 7 REST endpoints.
- Implemented the anti-herding design from the interim report: vote tallies are only revealed to a user after they have cast their own vote, preventing social influence bias.
- Added the frontend incidents.ts API module and extended MatchPage with a "Controversial Decisions" panel including incident creation form, vote buttons, hidden tallies, and expandable comment threads.
- Added a dedicated Recent Matches page accessed via a new top-level nav link, addressing the navigation pain point of needing multiple clicks to reach individual matches.
- Reorganised the top nav into two main items (Referees, Matches) plus the existing Admin link.

## Week 9 [w/c 30/03/2026]
- Major visual overhaul of the frontend, introducing a semantic colour palette layered on top of the existing dark theme.
- Redesigned the referee profile page with a new profile card containing an avatar circle (initials with a unique hue derived from the name), bias index donut gauge with green→amber→red gradient, semantic stat boxes, home/away split bar, and an SVG sparkline showing cards-per-match across recent matches.
- Added heatmap tinting to the league table - cards/match and fouls/match cells are tinted relative to the average across visible referees, with home/away columns getting consistent blue/coral colours so patterns jump out before reading the numbers.
- Updated the match events timeline with team-attributed colour pills so users can see at a glance which team each decision belongs to.
- Built the proper statistical bias index on the backend, replacing the crude client-side prototype. Implemented in RefereeAnalysisService using league-wide baselines (mean and sample standard deviation), Bayesian shrinkage to handle small sample sizes, and z-scores combined via Euclidean distance scaled to a 0–10 index.
- Added the /bias-index endpoint returning per-referee results plus the league baseline used for the computation, so the frontend has full transparency into how each score was derived.
- Updated the referee profile page to consume the real backend bias index, adding a z-score context panel that shows each component (cards/match z-score, home card % z-score) with colour coding by magnitude (green for ±0–1σ, amber for ±1–2σ, red for ±2σ+), plus the shrunk values and league averages for transparency.

## Week 10 [w/c 06/04/2026]
- Built the Bias Analysis page, addressing the gap that the stat pipeline was previously only visible on individual referee pages.
- The Bias Analysis page features filters for league/season/min-matches, a League Baseline card showing the mean and standard deviation for cards/match and home card % across all qualifying referees, and a leaderboard ranked by bias index with each row showing rank, avatar, name, both z-scores in colour, and the bias donut.
- Built the Compare Referees page allowing side-by-side comparison of any two referees - each panel shows the avatar, bias donut, full stat breakdown with semantic colours, z-scores, and home/away split bar.
- Added a centre divider with directional arrows pointing toward whichever referee has the higher value for each metric, with the absolute difference shown — useful for quickly identifying contrasts.
- Updated the top nav with five items (Referees, Bias Analysis, Compare, Matches, Admin)
- Added the Methodology page providing documentation of the bias index computation: the two underlying metrics, the Bayesian shrinkage formula, z-score interpretation, the Euclidean combination into the 0–10 index, and a limitations section.
- Wrote 13 unit tests for the bias index pipeline using JUnit 5 and Mockito, organised into four nested groups covering edge cases, baseline computation, Bayesian shrinkage, and z-score/bias index correctness. 
## Week 11 [w/c 13/04/2026]
- Identified and fixed a performance regression in the sync pipeline: the fixture lookup query was re-enriching already-processed fixtures during incremental syncs. Adding a NOT EXISTS subquery against fixture_events cut Serie A re-sync time from over 5 minutes to under 1 minute.
- Added CSV export buttons to the Bias Analysis leaderboard and Referee League Table, with each row carrying its own primary league (computed via correlated subquery) for offline analysis.
- Updated the back-button behaviour on referee and match pages to use React Router's useNavigate(-1) instead of a hardcoded link to home, so users return to the actual previous page.
- Dockerised the full stack with Dockerfiles for backend and frontend, plus a root docker-compose.yml orchestrating PostgreSQL, backend, and frontend with a DB dependency. The system can now be brought up with a single command.
- Bundled a 28MB seeded database snapshot (seed.sql) auto-loaded by Postgres on first startup, so markers can evaluate the system end-to-end without needing an API-Football key. Includes two pre-seeded demo accounts.
- Cleaned up the repo for submission: removed the hardcoded API key default from application.properties, removed a debug endpoint that exposed raw API responses without auth, regenerated the missing Maven wrapper files, moved the test class to the conventional src/test/java location, and tightened .gitignore.