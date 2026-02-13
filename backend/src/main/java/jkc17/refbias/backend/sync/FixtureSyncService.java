package jkc17.refbias.backend.sync;

import jkc17.refbias.backend.fixtures.FixtureEntity;
import jkc17.refbias.backend.fixtures.FixtureRepository;
import jkc17.refbias.backend.ingest.ApiSportsClient;
import jkc17.refbias.backend.referee.RefereeService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

import java.time.OffsetDateTime;

@Service
public class FixtureSyncService {

    private final ApiSportsClient api;
    private final FixtureRepository repo;

    private final RefereeService refereeService;

    public FixtureSyncService(ApiSportsClient api, FixtureRepository repo, RefereeService refereeService) {
        this.api = api;
        this.repo = repo;
        this.refereeService = refereeService;
    }


    @Transactional
    public FixtureEntity syncFixture(long fixtureId) {
        JsonNode root = api.getFixtureById(fixtureId);

        JsonNode response = root.path("response");
        if (!response.isArray() || response.size() == 0) {
            throw new IllegalStateException("No fixture found in API response for fixtureId=" + fixtureId);
        }

        JsonNode item = response.get(0);

        FixtureEntity fixture = repo.findById(fixtureId)
                .orElseGet(() -> {
                    FixtureEntity f = new FixtureEntity();
                    f.setFixtureId(fixtureId);
                    return f;
                });

        String refereeName = item.path("fixture").path("referee").isNull()
                ? null
                : item.path("fixture").path("referee").asText();

        fixture.setReferee(refereeName);
        fixture.setRefereeId(refereeService.getOrCreateId(refereeName));

        String kickoffStr = item.path("fixture").path("date").asText(null);
        fixture.setKickoff(kickoffStr == null ? null : OffsetDateTime.parse(kickoffStr));

        fixture.setLeagueId(item.path("league").path("id").isMissingNode() ? null : item.path("league").path("id").asInt());
        fixture.setSeason(item.path("league").path("season").isMissingNode() ? null : item.path("league").path("season").asInt());

        fixture.setHomeTeamId(item.path("teams").path("home").path("id").isMissingNode() ? null : item.path("teams").path("home").path("id").asInt());
        fixture.setAwayTeamId(item.path("teams").path("away").path("id").isMissingNode() ? null : item.path("teams").path("away").path("id").asInt());
        fixture.setHomeTeamName(item.path("teams").path("home").path("name").asText(null));
        fixture.setAwayTeamName(item.path("teams").path("away").path("name").asText(null));

        return repo.save(fixture);
    }
}
