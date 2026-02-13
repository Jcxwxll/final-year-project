package jkc17.refbias.backend.fixtures;

import jkc17.refbias.backend.sync.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/fixtures")
public class FixtureController {

    private final FixtureSyncService sync;
    private final FixtureRepository repo;
    private final FixtureBulkSyncService bulk;

    private final FixtureEnrichmentService enrich;

    private final FixtureEventSyncService eventSync;
    private final FixtureEventRepository eventRepo;

    private final FixtureStatsSyncService statSync;
    private final FixtureTeamStatRepository statRepo;
    private final SyncRunRepository syncRunRepo;

    public FixtureController(
            FixtureSyncService sync,
            FixtureRepository repo,
            FixtureBulkSyncService bulk,
            FixtureEnrichmentService enrich,
            FixtureEventSyncService eventSync,
            FixtureEventRepository eventRepo,
            FixtureStatsSyncService statSync,
            FixtureTeamStatRepository statRepo,
            SyncRunRepository syncRunRepo
    ) {
        this.sync = sync;
        this.repo = repo;
        this.bulk = bulk;
        this.enrich = enrich;
        this.eventSync = eventSync;
        this.eventRepo = eventRepo;
        this.statSync = statSync;
        this.statRepo = statRepo;
        this.syncRunRepo = syncRunRepo;
    }

    // Pull from API and store in DB (single fixture)
    @PostMapping("/{id}/sync")
    public FixtureEntity sync(@PathVariable long id) {
        return sync.syncFixture(id);
    }

    // Read from DB (single fixture)
    @GetMapping("/{id}")
    public ResponseEntity<FixtureEntity> get(@PathVariable long id) {
        return repo.findById(id).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }

    // List fixtures
    @GetMapping
    public List<FixtureEntity> list(
            @RequestParam(defaultValue = "50") int limit,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant before
    ) {
        int safeLimit = Math.min(Math.max(limit, 1), 200); // 1..200
        Pageable pageable = PageRequest.of(0, safeLimit);

        if (before == null) {
            return repo.findAllByOrderByUpdatedAtDesc(pageable);
        }
        return repo.findByUpdatedAtBeforeOrderByUpdatedAtDesc(before, pageable);
    }

    // Bulk sync fixtures by date (DEFAULT workflow now sync + enrich)
    @PostMapping("/sync")
    public BulkSyncAndEnrichResult syncByDate(
            @RequestParam LocalDate date,
            @RequestParam(required = false) Integer league,
            @RequestParam(required = false) Integer season,
            @RequestParam(required = false, defaultValue = "Europe/London") String timezone,
            @RequestParam(required = false, defaultValue = "true") boolean doEnrich
    ) {
        var syncResult = bulk.syncByDate(date, league, season, timezone);

        if (!doEnrich) {
            return new BulkSyncAndEnrichResult(
                    date, league, season, timezone,
                    syncResult.upserted(),
                    0, 0, 0
            );
        }

        var enrichResult = enrich.enrichByDate(date, league, season);

        return new BulkSyncAndEnrichResult(
                date, league, season, timezone,
                syncResult.upserted(),
                enrichResult.fixturesEnriched(),
                enrichResult.eventsUpserted(),
                enrichResult.statsUpserted()
        );
    }

    // Bulk sync fixtures by date RANGE
    @PostMapping("/sync-range")
    public RangeSyncResult syncByDateRange(
            @RequestParam LocalDate fromDate,
            @RequestParam LocalDate toDate,
            @RequestParam(required = false) Integer league,
            @RequestParam(required = false) Integer season,
            @RequestParam(required = false, defaultValue = "Europe/London") String timezone,
            @RequestParam(required = false, defaultValue = "true") boolean doEnrich
    ) {
        if (toDate.isBefore(fromDate)) {
            throw new IllegalArgumentException("toDate must not be before fromDate");
        }
        if (fromDate.until(toDate).getDays() > 90) {
            throw new IllegalArgumentException("Date range must not exceed 90 days");
        }

        String username = SecurityContextHolder.getContext().getAuthentication().getName();
        Instant startedAt = Instant.now();

        SyncRunEntity run = new SyncRunEntity();
        run.setFromDate(fromDate);
        run.setToDate(toDate);
        run.setLeagueId(league);
        run.setSeason(season);
        run.setStartedAt(startedAt);
        run.setTriggeredBy(username);

        int totalFixtures = 0;
        int totalEnriched = 0;
        int totalEvents = 0;
        int totalStats = 0;
        int daysProcessed = 0;

        try {
            for (LocalDate d = fromDate; !d.isAfter(toDate); d = d.plusDays(1)) {
                var syncResult = bulk.syncByDate(d, league, season, timezone);
                totalFixtures += syncResult.upserted();

                if (doEnrich) {
                    var enrichResult = enrich.enrichByDate(d, league, season);
                    totalEnriched += enrichResult.fixturesEnriched();
                    totalEvents += enrichResult.eventsUpserted();
                    totalStats += enrichResult.statsUpserted();
                }

                daysProcessed++;
            }

            run.setStatus("SUCCESS");
        } catch (Exception e) {
            run.setStatus("FAILED");
            run.setErrorMessage(e.getMessage());
            throw e;
        } finally {
            run.setDaysProcessed(daysProcessed);
            run.setFixturesUpserted(totalFixtures);
            run.setFixturesEnriched(totalEnriched);
            run.setEventsUpserted(totalEvents);
            run.setStatsUpserted(totalStats);
            run.setFinishedAt(Instant.now());
            syncRunRepo.save(run);
        }

        return new RangeSyncResult(
                fromDate, toDate, league, season, timezone,
                daysProcessed, totalFixtures, totalEnriched, totalEvents, totalStats
        );
    }

    // Sync run history
    @GetMapping("/sync-runs")
    public List<SyncRunEntity> syncRuns(
            @RequestParam(defaultValue = "50") int limit
    ) {
        int safeLimit = Math.min(Math.max(limit, 1), 200);
        return syncRunRepo.findAllByOrderByFinishedAtDesc(PageRequest.of(0, safeLimit));
    }

    public record RangeSyncResult(
            LocalDate fromDate,
            LocalDate toDate,
            Integer league,
            Integer season,
            String timezone,
            int daysProcessed,
            int fixturesUpserted,
            int fixturesEnriched,
            int eventsUpserted,
            int statsUpserted
    ) {}

    // enrich only (by date)
    @PostMapping("/enrich")
    public FixtureEnrichmentService.BulkEnrichResult enrichByDate(
            @RequestParam LocalDate date,
            @RequestParam(required = false) Integer league,
            @RequestParam(required = false) Integer season
    ) {
        return enrich.enrichByDate(date, league, season);
    }


    // enrich only (single fixture)
    @PostMapping("/{id}/enrich")
    public Map<String, Object> enrichFixture(@PathVariable long id) {
        int events = eventSync.syncEvents(id);
        int stats = statSync.syncStats(id);
        return Map.of("fixtureId", id, "eventsUpserted", events, "statsUpserted", stats);
    }

    // -------- EVENTS --------

    // Sync events for a fixture (cards, goals, etc.)
    @PostMapping("/{id}/events/sync")
    public Map<String, Object> syncEvents(@PathVariable long id) {
        int count = eventSync.syncEvents(id);
        return Map.of("fixtureId", id, "eventsUpserted", count);
    }

    // Get events for a fixture (from DB)
    @GetMapping("/{id}/events")
    public List<FixtureEventEntity> getEvents(@PathVariable long id) {
        return eventRepo.findByFixtureIdOrderByElapsedAscExtraAsc(id);
    }

    // -------- STATS --------

    // Sync team stats for a fixture (fouls etc.)
    @PostMapping("/{id}/stats/sync")
    public Map<String, Object> syncStats(@PathVariable long id) {
        int count = statSync.syncStats(id);
        return Map.of("fixtureId", id, "statsUpserted", count);
    }

    // Get team stats for a fixture (from DB)
    @GetMapping("/{id}/stats")
    public List<FixtureTeamStatEntity> getStats(@PathVariable long id) {
        return statRepo.findByFixtureId(id);
    }

    public record BulkSyncAndEnrichResult(
            LocalDate date,
            Integer league,
            Integer season,
            String timezone,
            int fixturesUpserted,
            int fixturesEnriched,
            int eventsUpserted,
            int statsUpserted
    ) {}
}
