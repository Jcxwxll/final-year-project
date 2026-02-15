package jkc17.refbias.backend.sync;

import jkc17.refbias.backend.fixtures.FixtureEventEntity;
import jkc17.refbias.backend.fixtures.FixtureEventRepository;
import jkc17.refbias.backend.ingest.ApiSportsClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;

/**
 * Syncs match events (goals, cards, substitutions, VAR decisions) from the external API.
 *
 * Called by FixtureEnrichmentService during the enrichment phase.
 *
 * Strategy: DELETE-then-INSERT.
 *   - All existing events for the fixture are deleted first, then re-inserted from the API.
 *   - This is simpler than diffing individual events (which have no stable external ID)
 *     and ensures we always have the latest data after a re-sync.
 *   - Safe because this runs within a @Transactional boundary - if the insert fails,
 *     the delete is also rolled back.
 *
 * Event types from the API include:
 *   - "Goal" (detail: "Normal Goal", "Penalty", "Own Goal")
 *   - "Card" (detail: "Yellow Card", "Red Card", "Second Yellow card")
 *   - "subst" (substitutions)
 *   - "Var" (VAR decisions)
 *
 */
@Service
public class FixtureEventSyncService {

    private final ApiSportsClient api;
    private final FixtureEventRepository repo;

    public FixtureEventSyncService(ApiSportsClient api, FixtureEventRepository repo) {
        this.api = api;
        this.repo = repo;
    }

    /**
     * Fetch events from the API for a single fixture and replace all stored events.
     *
     * @param fixtureId The API-Football fixture ID
     * @return The number of events inserted
     */
    @Transactional
    public int syncEvents(long fixtureId) {
        JsonNode root = api.getFixtureEvents(fixtureId);

        // Delete then insert strategy for re-sync
        repo.deleteByFixtureId(fixtureId);

        List<FixtureEventEntity> batch = new ArrayList<>();
        for (JsonNode item : root.path("response")) {
            FixtureEventEntity e = new FixtureEventEntity();
            e.setFixtureId(fixtureId);

            // Match minute (elapsed) and stoppage time (extra)
            e.setElapsed(item.path("time").path("elapsed").isMissingNode() ? null : item.path("time").path("elapsed").asInt());
            e.setExtra(item.path("time").path("extra").isNull() ? null : item.path("time").path("extra").asInt());

            // Team, player, and assist IDs (nullable - some events like VAR have no player)
            JsonNode teamIdNode = item.path("team").path("id");
            e.setTeamId(teamIdNode.isMissingNode() || teamIdNode.isNull() ? null : teamIdNode.asInt());
            JsonNode playerIdNode = item.path("player").path("id");
            e.setPlayerId(playerIdNode.isMissingNode() || playerIdNode.isNull() ? null : playerIdNode.asInt());
            JsonNode assistIdNode = item.path("assist").path("id");
            e.setAssistId(assistIdNode.isMissingNode() || assistIdNode.isNull() ? null : assistIdNode.asInt());

            // Event classification: type (e.g. "Card") and detail (e.g. "Yellow Card")
            e.setType(item.path("type").asText(null));
            e.setDetail(item.path("detail").asText(null));
            e.setComments(item.path("comments").isNull() ? null : item.path("comments").asText());

            batch.add(e);
        }

        repo.saveAll(batch);
        return batch.size();
    }
}