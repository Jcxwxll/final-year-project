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

/**
 * Syncs per-team match statistics from the external API into the fixture_team_stats table.
 *
 * Statistics include: Fouls, Yellow Cards, Red Cards, Shots on Goal, Possession,
 * Corner Kicks, Offsides, etc. - the API returns 16 stat types per team per match.
 *
 * Dual-value storage: Each stat is stored with both:
 *   - value_text: the raw string from the API (e.g. "55%", "12")
 *   - value_number: a parsed BigDecimal for numeric operations (e.g. 55.0, 12.0)
 *   This handles stats like possession ("55%") where both the display text and
 *   the numeric value are useful.
 *
 */
@Service
public class FixtureStatsSyncService {

    private final ApiSportsClient api;
    private final FixtureTeamStatRepository repo;

    public FixtureStatsSyncService(ApiSportsClient api, FixtureTeamStatRepository repo) {
        this.api = api;
        this.repo = repo;
    }

    /**
     * Fetch team statistics from the API for a single fixture and replace all stored stats.
     *
     * @param fixtureId The API-Football fixture ID
     * @return The number of stat rows inserted (typically ~32: ~16 stat types × 2 teams)
     */
    @Transactional
    public int syncStats(long fixtureId) {
        JsonNode root = api.getFixtureStatistics(fixtureId);

        // Delete existing stats for this fixture before re-inserting
        repo.deleteByFixtureId(fixtureId);

        List<FixtureTeamStatEntity> batch = new ArrayList<>();

        // The API response contains one block per team, each with a "statistics" array
        for (JsonNode teamBlock : root.path("response")) {
            Integer teamId = teamBlock.path("team").path("id").isMissingNode() ? null : teamBlock.path("team").path("id").asInt();
            if (teamId == null) continue; // Skip if no team ID

            for (JsonNode stat : teamBlock.path("statistics")) {
                String type = stat.path("type").asText(null);
                JsonNode value = stat.path("value");

                FixtureTeamStatEntity row = new FixtureTeamStatEntity();
                row.setFixtureId(fixtureId);
                row.setTeamId(teamId);
                row.setStatType(type);

                // Parse the value into both text and numeric forms
                if (value.isNull() || value.isMissingNode()) {
                    row.setValueText(null);
                    row.setValueNumber(null);
                } else if (value.isNumber()) {
                    // Direct numeric value (e.g. fouls: 12)
                    row.setValueNumber(new BigDecimal(value.asText()));
                    row.setValueText(value.asText());
                } else {
                    // String value - often "55%" for possession or "12" as text
                    String text = value.asText();
                    row.setValueText(text);

                    // Attempt to parse the numeric portion (strip "%" suffix)
                    String cleaned = text.replace("%", "").trim();
                    try {
                        row.setValueNumber(new BigDecimal(cleaned));
                    } catch (Exception ignore) {
                        row.setValueNumber(null); // Non-numeric strings (rare) get null
                    }
                }

                batch.add(row);
            }
        }

        repo.saveAll(batch);
        return batch.size();
    }
}