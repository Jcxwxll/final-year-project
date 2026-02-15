package jkc17.refbias.backend.sync;

import jkc17.refbias.backend.fixtures.FixtureRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

/**
 * Enrichment service, the second phase of the data sync
 *
 * After FixtureBulkSyncService pulls base fixture data (teams, referee, kickoff, score),
 * this service enriches each fixture with:
 *   1. Events (goals, cards, substitutions, VAR decisions) via FixtureEventSyncService
 *   2. Team statistics (fouls, possession, shots, cards) via FixtureStatsSyncService
 *
 * The two phase design exists because the external API requires SEPARATE requests for
 * events and stats (one per fixture), which are rate-limited. Decoupling sync from
 * enrichment allows:
 *   - Syncing fixtures quickly first (1 API call per date)
 *   - Enriching at a controlled pace (2 API calls per fixture: events + stats)
 *   - Re enriching individual fixtures without re-syncing everything
 *
 * Enrichment is triggered automatically after a bulk sync,
 */
@Service
public class FixtureEnrichmentService {

    private final FixtureRepository fixtureRepo;
    private final FixtureEventSyncService eventSync;
    private final FixtureStatsSyncService statsSync;

    public FixtureEnrichmentService(
            FixtureRepository fixtureRepo,
            FixtureEventSyncService eventSync,
            FixtureStatsSyncService statsSync
    ) {
        this.fixtureRepo = fixtureRepo;
        this.eventSync = eventSync;
        this.statsSync = statsSync;
    }

    /**
     * Enrich a single fixture: fetch its events and team stats from the external API
     * and store them in the database.
     */
    @Transactional
    public EnrichResult enrichFixture(long fixtureId) {
        int events = eventSync.syncEvents(fixtureId);  // Fetches & stores match events
        int stats = statsSync.syncStats(fixtureId);      // Fetches & stores team statistics
        return new EnrichResult(fixtureId, events, stats);
    }

    /**
     * Enrich ALL fixtures for a given date (optionally filtered by league/season).
     *
     * Steps:
     *  1. Query the DB for fixture IDs that fall within the date range.
     *  2. For each fixture, call enrichFixture() which makes 2 API requests (events + stats).
     *  3. Return aggregate counts of what was upserted.
     */
    @Transactional
    public BulkEnrichResult enrichByDate(LocalDate date, Integer league, Integer season) {
        // Define the UTC date range for the kickoff query
        OffsetDateTime from = date.atStartOfDay().atOffset(ZoneOffset.UTC);
        OffsetDateTime to = date.plusDays(1).atStartOfDay().atOffset(ZoneOffset.UTC);

        // Find all fixture IDs in our DB matching the date/league/season filters
        List<Long> fixtureIds = fixtureRepo.findFixtureIdsByKickoffBetween(from, to, league, season);

        int fixtures = 0;
        int eventsTotal = 0;
        int statsTotal = 0;

        // Enrich each fixture one-by-one (rate-limited by ApiSportsClient's throttle)
        for (Long id : fixtureIds) {
            var r = enrichFixture(id);
            fixtures++;
            eventsTotal += r.eventsUpserted();
            statsTotal += r.statsUpserted();
        }

        return new BulkEnrichResult(date, league, season, fixtures, eventsTotal, statsTotal);
    }

    /** Result of enriching a single fixture. */
    public record EnrichResult(long fixtureId, int eventsUpserted, int statsUpserted) {}

    /** Aggregate result of enriching all fixtures for a date. */
    public record BulkEnrichResult(LocalDate date, Integer league, Integer season,
                                   int fixturesEnriched, int eventsUpserted, int statsUpserted) {}
}