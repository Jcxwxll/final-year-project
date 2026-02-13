package jkc17.refbias.backend.sync;

import jkc17.refbias.backend.fixtures.FixtureRepository;
import jkc17.refbias.backend.sync.FixtureEventSyncService;
import jkc17.refbias.backend.sync.FixtureStatsSyncService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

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

    @Transactional
    public EnrichResult enrichFixture(long fixtureId) {
        int events = eventSync.syncEvents(fixtureId);
        int stats = statsSync.syncStats(fixtureId);
        return new EnrichResult(fixtureId, events, stats);
    }

    @Transactional
    public BulkEnrichResult enrichByDate(LocalDate date, Integer league, Integer season) {
        OffsetDateTime from = date.atStartOfDay().atOffset(ZoneOffset.UTC);
        OffsetDateTime to = date.plusDays(1).atStartOfDay().atOffset(ZoneOffset.UTC);

        // You'll need a repository method for this (see below)
        List<Long> fixtureIds = fixtureRepo.findFixtureIdsByKickoffBetween(from, to, league, season);

        int fixtures = 0;
        int eventsTotal = 0;
        int statsTotal = 0;

        for (Long id : fixtureIds) {
            var r = enrichFixture(id);
            fixtures++;
            eventsTotal += r.eventsUpserted();
            statsTotal += r.statsUpserted();
        }

        return new BulkEnrichResult(date, league, season, fixtures, eventsTotal, statsTotal);
    }

    public record EnrichResult(long fixtureId, int eventsUpserted, int statsUpserted) {}
    public record BulkEnrichResult(LocalDate date, Integer league, Integer season,
                                   int fixturesEnriched, int eventsUpserted, int statsUpserted) {}
}
