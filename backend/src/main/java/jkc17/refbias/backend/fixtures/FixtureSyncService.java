package jkc17.refbias.backend.fixtures;

import jkc17.refbias.backend.ingest.ApiSportsClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

@Service
public class FixtureSyncService {

    private final ApiSportsClient api;
    private final FixtureRepository repo;

    public FixtureSyncService(ApiSportsClient api, FixtureRepository repo) {
        this.api = api;
        this.repo = repo;
    }

    @Transactional
    public FixtureEntity syncFixture(long fixtureId) {
        JsonNode root = api.getFixtureById(fixtureId);

        JsonNode first = root.path("response").isArray() && root.path("response").size() > 0
                ? root.path("response").get(0)
                : null;

        if (first == null) {
            throw new IllegalArgumentException("No fixture found for id " + fixtureId);
        }

        long id = first.path("fixture").path("id").asLong();
        JsonNode refNode = first.path("fixture").path("referee");
        String referee = (refNode.isNull() ? null : refNode.asText());

        FixtureEntity entity = new FixtureEntity();
        entity.setFixtureId(id);
        entity.setReferee(referee);

        return repo.save(entity); // upsert (because fixture_id is PK)
    }
}
