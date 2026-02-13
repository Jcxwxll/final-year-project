package jkc17.refbias.backend.sync;

import jkc17.refbias.backend.fixtures.FixtureEventEntity;
import jkc17.refbias.backend.fixtures.FixtureEventRepository;
import jkc17.refbias.backend.ingest.ApiSportsClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;

@Service
public class FixtureEventSyncService {

    private final ApiSportsClient api;
    private final FixtureEventRepository repo;

    public FixtureEventSyncService(ApiSportsClient api, FixtureEventRepository repo) {
        this.api = api;
        this.repo = repo;
    }

    @Transactional
    public int syncEvents(long fixtureId) {
        JsonNode root = api.getFixtureEvents(fixtureId);

        // Simple “idempotent” approach: replace all events for this fixture
        repo.deleteByFixtureId(fixtureId);

        List<FixtureEventEntity> batch = new ArrayList<>();
        for (JsonNode item : root.path("response")) {
            FixtureEventEntity e = new FixtureEventEntity();
            e.setFixtureId(fixtureId);

            e.setElapsed(item.path("time").path("elapsed").isMissingNode() ? null : item.path("time").path("elapsed").asInt());
            e.setExtra(item.path("time").path("extra").isNull() ? null : item.path("time").path("extra").asInt());
            JsonNode teamIdNode = item.path("team").path("id");
            e.setTeamId(teamIdNode.isMissingNode() || teamIdNode.isNull() ? null : teamIdNode.asInt());
            JsonNode playerIdNode = item.path("player").path("id");
            e.setPlayerId(playerIdNode.isMissingNode() || playerIdNode.isNull() ? null : playerIdNode.asInt());
            JsonNode assistIdNode = item.path("assist").path("id");
            e.setAssistId(assistIdNode.isMissingNode() || assistIdNode.isNull() ? null : assistIdNode.asInt());
            e.setType(item.path("type").asText(null));
            e.setDetail(item.path("detail").asText(null));
            e.setComments(item.path("comments").isNull() ? null : item.path("comments").asText());

            batch.add(e);
        }

        repo.saveAll(batch);
        return batch.size();
    }
}
