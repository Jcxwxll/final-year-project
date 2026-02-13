package jkc17.refbias.backend.sync;

import jkc17.refbias.backend.fixtures.FixtureTeamStatEntity;
import jkc17.refbias.backend.fixtures.FixtureTeamStatRepository;
import jkc17.refbias.backend.ingest.ApiSportsClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Service
public class FixtureStatsSyncService {

    private final ApiSportsClient api;
    private final FixtureTeamStatRepository repo;

    public FixtureStatsSyncService(ApiSportsClient api, FixtureTeamStatRepository repo) {
        this.api = api;
        this.repo = repo;
    }

    @Transactional
    public int syncStats(long fixtureId) {
        JsonNode root = api.getFixtureStatistics(fixtureId);

        repo.deleteByFixtureId(fixtureId);

        List<FixtureTeamStatEntity> batch = new ArrayList<>();

        for (JsonNode teamBlock : root.path("response")) {
            Integer teamId = teamBlock.path("team").path("id").isMissingNode() ? null : teamBlock.path("team").path("id").asInt();
            if (teamId == null) continue;

            for (JsonNode stat : teamBlock.path("statistics")) {
                String type = stat.path("type").asText(null);
                JsonNode value = stat.path("value");

                FixtureTeamStatEntity row = new FixtureTeamStatEntity();
                row.setFixtureId(fixtureId);
                row.setTeamId(teamId);
                row.setStatType(type);

                if (value.isNull() || value.isMissingNode()) {
                    row.setValueText(null);
                    row.setValueNumber(null);
                } else if (value.isNumber()) {
                    row.setValueNumber(new BigDecimal(value.asText()));
                    row.setValueText(value.asText());
                } else {
                    // Often strings like "55%" or "12"
                    String text = value.asText();
                    row.setValueText(text);

                    String cleaned = text.replace("%", "").trim();
                    try {
                        row.setValueNumber(new BigDecimal(cleaned));
                    } catch (Exception ignore) {
                        row.setValueNumber(null);
                    }
                }

                batch.add(row);
            }
        }

        repo.saveAll(batch);
        return batch.size();
    }
}
