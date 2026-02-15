package jkc17.refbias.backend.sync;

import jkc17.refbias.backend.fixtures.FixtureEntity;
import jkc17.refbias.backend.fixtures.FixtureRepository;
import jkc17.refbias.backend.league.LeagueEntity;
import jkc17.refbias.backend.league.LeagueRepository;
import jkc17.refbias.backend.ingest.ApiSportsClient;
import jkc17.refbias.backend.referee.RefereeService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Service responsible for bulk syncing fixture data from the external API into PostgreSQL.
 *
 * This is the PRIMARY ingestion entry point for match data. The workflow is:
 *   1. Admin triggers a sync (via FixtureController) for a date + optional league/season.
 *   2. This service calls ApiSportsClient.getFixturesByDate() to fetch all matching fixtures.
 *   3. Each API response item is mapped to a FixtureEntity, with:
 *       - League info upserted into the leagues table (if not already present).
 *       - Referee name parsed and normalised via RefereeService.getOrCreateId(),
 *         which splits "Name, Country" format, deduplicates, and assigns a stable referee_id.
 *   4. All fixtures are saved via repo.saveAll() within a single @Transactional boundary.
 *
 */
@Service
public class FixtureBulkSyncService {

    private final ApiSportsClient api;
    private final FixtureRepository repo;
    private final RefereeService refereeService;
    private final LeagueRepository leagueRepo;

    public FixtureBulkSyncService(ApiSportsClient api, FixtureRepository repo,
                                  RefereeService refereeService, LeagueRepository leagueRepo) {
        this.api = api;
        this.repo = repo;
        this.refereeService = refereeService;
        this.leagueRepo = leagueRepo;
    }

    /**
     * Sync all fixtures for a given date from the external API into the database.
     *
     * @param date      The match date to sync (e.g. 2025-01-15)
     * @param league    Optional API-Football league ID filter (e.g. 39 = Premier League)
     * @param season    Optional season year filter (e.g. 2024 = 2024/25 season)
     * @param timezone  Timezone for the API query (defaults to Europe/London in controller)
     * @return          A summary record of how many fixtures were upserted
     */
    @Transactional
    public BulkSyncResult syncByDate(LocalDate date, Integer league, Integer season, String timezone) {

        // Step 1 Fetch all fixtures for this date from the external API
        JsonNode root = api.getFixturesByDate(date, league, season, timezone);

        // Step 2 Check for API-level errors in the response payload
        JsonNode errors = root.path("errors");
        if (errors != null && errors.isObject() && errors.size() > 0) {
            throw new IllegalStateException("API errors: " + errors.toString());
        }

        List<FixtureEntity> batch = new ArrayList<>();

        // Step 3 Pre-check which fixture IDs already exist in our DB.
        // This is needed because FixtureEntity uses a manually assigned @Id (fixtureId from the API),
        // so JPA can't automatically tell whether to INSERT or UPDATE.
        List<Long> incomingIds = new ArrayList<>();
        for (JsonNode item : root.path("response")) {
            incomingIds.add(item.path("fixture").path("id").asLong());
        }
        var existingIds = new java.util.HashSet<>(
                repo.findAllById(incomingIds).stream().map(FixtureEntity::getFixtureId).toList()
        );

        // Step 4 Map each API response item to a FixtureEntity
        for (JsonNode item : root.path("response")) {
            long fixtureId = item.path("fixture").path("id").asLong();

            // Extract referee name
            String referee = item.path("fixture").path("referee").isNull()
                    ? null
                    : item.path("fixture").path("referee").asText();

            // Parse kickoff timestamp
            String kickoffStr = item.path("fixture").path("date").asText(null);
            OffsetDateTime kickoff = kickoffStr == null ? null : OffsetDateTime.parse(kickoffStr);

            // Extract league and season metadata
            Integer leagueId = item.path("league").path("id").isMissingNode() ? null : item.path("league").path("id").asInt();
            Integer seasonYear = item.path("league").path("season").isMissingNode() ? null : item.path("league").path("season").asInt();

            // Upsert league info into the leagues lookup table (only if not already present)
            if (leagueId != null) {
                String leagueName = item.path("league").path("name").asText(null);
                String leagueCountry = item.path("league").path("country").asText(null);
                String leagueLogo = item.path("league").path("logo").asText(null);
                if (leagueName != null && !leagueRepo.existsById(leagueId)) {
                    LeagueEntity le = new LeagueEntity();
                    le.setLeagueId(leagueId);
                    le.setName(leagueName);
                    le.setCountry(leagueCountry);
                    le.setLogoUrl(leagueLogo);
                    leagueRepo.save(le);
                }
            }

            // Extract team info
            Integer homeTeamId = item.path("teams").path("home").path("id").isMissingNode() ? null : item.path("teams").path("home").path("id").asInt();
            Integer awayTeamId = item.path("teams").path("away").path("id").isMissingNode() ? null : item.path("teams").path("away").path("id").asInt();
            String homeTeamName = item.path("teams").path("home").path("name").asText(null);
            String awayTeamName = item.path("teams").path("away").path("name").asText(null);

            // Extract final scores (null if match hasn't been played yet)
            JsonNode goalsNode = item.path("goals");
            Integer homeScore = goalsNode.path("home").isNull() || goalsNode.path("home").isMissingNode()
                    ? null : goalsNode.path("home").asInt();
            Integer awayScore = goalsNode.path("away").isNull() || goalsNode.path("away").isMissingNode()
                    ? null : goalsNode.path("away").asInt();

            // Build the entity, marking it as existing if we already have it (triggers UPDATE vs INSERT)
            FixtureEntity e = new FixtureEntity();
            e.setFixtureId(fixtureId);
            if (existingIds.contains(fixtureId)) {
                e.markExisting(); // Tells JPA to merge() rather than persist()
            }
            e.setReferee(referee);
            e.setKickoff(kickoff);
            e.setLeagueId(leagueId);
            e.setSeason(seasonYear);
            e.setHomeTeamId(homeTeamId);
            e.setAwayTeamId(awayTeamId);
            e.setHomeTeamName(homeTeamName);
            e.setAwayTeamName(awayTeamName);
            e.setHomeScore(homeScore);
            e.setAwayScore(awayScore);
            // Normalise referee: splits "Name, Country", finds or creates in referees table
            e.setRefereeId(refereeService.getOrCreateId(referee));

            batch.add(e);
        }

        // Step 5 Persist the entire batch in one go
        repo.saveAll(batch);

        return new BulkSyncResult(date, league, season, timezone, batch.size());
    }

    /** Immutable result record returned to the controller/caller after a bulk sync. */
    public record BulkSyncResult(LocalDate date, Integer league, Integer season, String timezone, int upserted) {}
}