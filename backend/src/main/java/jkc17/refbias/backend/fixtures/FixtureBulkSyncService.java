package jkc17.refbias.backend.fixtures;

import jkc17.refbias.backend.ingest.ApiSportsClient;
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

    public FixtureBulkSyncService(ApiSportsClient api, FixtureRepository repo) {
        this.api = api;
        this.repo = repo;
    }

    @Transactional
    public BulkSyncResult syncByDate(LocalDate date, Integer league, Integer season, String timezone) {

        JsonNode root = api.getFixturesByDate(date, league, season, timezone);

        // If the API returns errors, fail loudly so you see it immediately
        JsonNode errors = root.path("errors");
        if (errors != null && errors.isObject() && errors.size() > 0) {
            throw new IllegalStateException("API errors: " + errors.toString());
        }

        List<FixtureEntity> batch = new ArrayList<>();
        for (JsonNode item : root.path("response")) {
            long fixtureId = item.path("fixture").path("id").asLong();

            String referee = item.path("fixture").path("referee").isNull()
                    ? null
                    : item.path("fixture").path("referee").asText();

            String kickoffStr = item.path("fixture").path("date").asText(null);
            OffsetDateTime kickoff = kickoffStr == null ? null : OffsetDateTime.parse(kickoffStr);

            Integer leagueId = item.path("league").path("id").isMissingNode() ? null : item.path("league").path("id").asInt();
            Integer seasonYear = item.path("league").path("season").isMissingNode() ? null : item.path("league").path("season").asInt();

            FixtureEntity e = new FixtureEntity();
            e.setFixtureId(fixtureId);
            e.setReferee(referee);
            e.setKickoff(kickoff);
            e.setLeagueId(leagueId);
            e.setSeason(seasonYear);

            batch.add(e);
        }

        repo.saveAll(batch);

        return new BulkSyncResult(date, league, season, timezone, batch.size());
    }

    public record BulkSyncResult(LocalDate date, Integer league, Integer season, String timezone, int upserted) {}
}
