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


    @Transactional
    public BulkSyncResult syncByDate(LocalDate date, Integer league, Integer season, String timezone) {

        JsonNode root = api.getFixturesByDate(date, league, season, timezone);

        JsonNode errors = root.path("errors");
        if (errors != null && errors.isObject() && errors.size() > 0) {
            throw new IllegalStateException("API errors: " + errors.toString());
        }

        List<FixtureEntity> batch = new ArrayList<>();
        // Collect all fixture IDs from the API response first,
        // then check which already exist so JPA does UPDATE (merge) vs INSERT (persist)
        List<Long> incomingIds = new ArrayList<>();
        for (JsonNode item : root.path("response")) {
            incomingIds.add(item.path("fixture").path("id").asLong());
        }
        var existingIds = new java.util.HashSet<>(
                repo.findAllById(incomingIds).stream().map(FixtureEntity::getFixtureId).toList()
        );

        for (JsonNode item : root.path("response")) {
            long fixtureId = item.path("fixture").path("id").asLong();

            String referee = item.path("fixture").path("referee").isNull()
                    ? null
                    : item.path("fixture").path("referee").asText();


            String kickoffStr = item.path("fixture").path("date").asText(null);
            OffsetDateTime kickoff = kickoffStr == null ? null : OffsetDateTime.parse(kickoffStr);

            Integer leagueId = item.path("league").path("id").isMissingNode() ? null : item.path("league").path("id").asInt();
            Integer seasonYear = item.path("league").path("season").isMissingNode() ? null : item.path("league").path("season").asInt();

            // Upsert league info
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

            Integer homeTeamId = item.path("teams").path("home").path("id").isMissingNode() ? null : item.path("teams").path("home").path("id").asInt();
            Integer awayTeamId = item.path("teams").path("away").path("id").isMissingNode() ? null : item.path("teams").path("away").path("id").asInt();
            String homeTeamName = item.path("teams").path("home").path("name").asText(null);
            String awayTeamName = item.path("teams").path("away").path("name").asText(null);

            JsonNode goalsNode = item.path("goals");
            Integer homeScore = goalsNode.path("home").isNull() || goalsNode.path("home").isMissingNode()
                    ? null : goalsNode.path("home").asInt();
            Integer awayScore = goalsNode.path("away").isNull() || goalsNode.path("away").isMissingNode()
                    ? null : goalsNode.path("away").asInt();

            FixtureEntity e = new FixtureEntity();
            e.setFixtureId(fixtureId);
            if (existingIds.contains(fixtureId)) {
                e.markExisting();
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
            e.setRefereeId(refereeService.getOrCreateId(referee));

            batch.add(e);
        }

        repo.saveAll(batch);

        return new BulkSyncResult(date, league, season, timezone, batch.size());
    }

    public record BulkSyncResult(LocalDate date, Integer league, Integer season, String timezone, int upserted) {}
}