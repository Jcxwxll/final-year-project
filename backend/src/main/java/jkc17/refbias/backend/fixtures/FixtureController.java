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

/**
 * REST controller for fixture data - both READ operations (public) and
 * WRITE/SYNC operations (admin-only).
 *
 * This controller has two main responsibilities:
 *
 * 1. PUBLIC READ ENDPOINTS:
 *    - GET /api/fixtures       -> List recent fixtures (paginated)
 *    - GET /api/fixtures/{id}  -> Single fixture detail
 *    - GET /api/fixtures/{id}/events -> Match events for a fixture
 *    - GET /api/fixtures/{id}/stats  -> Team stats for a fixture
 *
 * 2. ADMIN SYNC ENDPOINTS (trigger the data pipeline):
 *    - POST /api/fixtures/sync          -> Sync a single date (+ optional enrichment)
 *    - POST /api/fixtures/sync-range    -> Sync a date range (the main workflow)
 *    - POST /api/fixtures/{id}/enrich   -> Enrich a single fixture
 *    - POST /api/fixtures/{id}/events/sync -> Re-sync events for one fixture
 *    - POST /api/fixtures/{id}/stats/sync  -> Re-sync stats for one fixture
 *    - GET  /api/fixtures/sync-runs     -> View sync run history (audit trail)
 *
 */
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

    // ======================== PUBLIC READ ENDPOINTS ========================

    /** Read a single fixture from the database. */
    @GetMapping("/{id}")
    public ResponseEntity<FixtureEntity> get(@PathVariable long id) {
        return repo.findById(id).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }

    /**
     * List fixtures ordered by last update time.
     * Supports cursor-based pagination via the 'before' parameter.
     * Limit is clamped to 1..200 to prevent excessive result sets.
     */
    @GetMapping
    public List<FixtureEntity> list(
            @RequestParam(defaultValue = "50") int limit,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant before
    ) {
        int safeLimit = Math.min(Math.max(limit, 1), 200);
        Pageable pageable = PageRequest.of(0, safeLimit);

        if (before == null) {
            return repo.findAllByOrderByUpdatedAtDesc(pageable);
        }
        return repo.findByUpdatedAtBeforeOrderByUpdatedAtDesc(before, pageable);
    }

    /** Get events for a fixture (cards, goals, etc.) - read from DB. */
    @GetMapping("/{id}/events")
    public List<FixtureEventEntity> getEvents(@PathVariable long id) {
        return eventRepo.findByFixtureIdOrderByElapsedAscExtraAsc(id);
    }

    /** Get team stats for a fixture (fouls, possession, etc.) - read from DB. */
    @GetMapping("/{id}/stats")
    public List<FixtureTeamStatEntity> getStats(@PathVariable long id) {
        return statRepo.findByFixtureId(id);
    }

    /** View sync run audit history (admin-only). */
    @GetMapping("/sync-runs")
    public List<SyncRunEntity> syncRuns(
            @RequestParam(defaultValue = "50") int limit
    ) {
        int safeLimit = Math.min(Math.max(limit, 1), 200);
        return syncRunRepo.findAllByOrderByFinishedAtDesc(PageRequest.of(0, safeLimit));
    }

    // ======================== ADMIN SYNC ENDPOINTS ========================

    /** Sync a single fixture by ID from the external API (rarely used directly). */
    @PostMapping("/{id}/sync")
    public FixtureEntity sync(@PathVariable long id) {
        return sync.syncFixture(id);
    }

    /**
     * Sync all fixtures for a single date. By default also enriches (events + stats).
     * This is the simpler sync endpoint - for multi-day operations, use sync-range.
     */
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
                    syncResult.upserted(), 0, 0, 0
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

    /**
     * PRIMARY ADMIN WORKFLOW: Sync a date range (up to 90 days).
     *
     * Process:
     *   1. Validate the range (toDate >= fromDate, max 90 days).
     *   2. Record the authenticated admin's username for the audit trail.
     *   3. Iterate day-by-day: sync fixtures + optionally enrich each day.
     *   4. Accumulate totals and save the run result to sync_runs table.
     *   5. On exception: mark run as FAILED, save error message, re-throw.
     *
     * The day-by-day iteration handles the API's date-based query structure
     * and ensures partial progress is recorded even if the job fails mid-way.
     */
    @PostMapping("/sync-range")
    public RangeSyncResult syncByDateRange(
            @RequestParam LocalDate fromDate,
            @RequestParam LocalDate toDate,
            @RequestParam(required = false) Integer league,
            @RequestParam(required = false) Integer season,
            @RequestParam(required = false, defaultValue = "Europe/London") String timezone,
            @RequestParam(required = false, defaultValue = "true") boolean doEnrich
    ) {
        // Input validation
        if (toDate.isBefore(fromDate)) {
            throw new IllegalArgumentException("toDate must not be before fromDate");
        }
        if (fromDate.until(toDate).getDays() > 90) {
            throw new IllegalArgumentException("Date range must not exceed 90 days");
        }

        // Capture the admin who triggered this sync for the audit trail
        String username = SecurityContextHolder.getContext().getAuthentication().getName();
        Instant startedAt = Instant.now();

        // Create the audit record (will be completed in the finally block)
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
            // Iterate day-by-day through the date range
            for (LocalDate d = fromDate; !d.isAfter(toDate); d = d.plusDays(1)) {
                // Phase 1: Sync fixtures for this date from the external API
                var syncResult = bulk.syncByDate(d, league, season, timezone);
                totalFixtures += syncResult.upserted();

                // Phase 2: Enrich each fixture with events + stats (if enabled)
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
            throw e; // Re-throw so the HTTP response reflects the error
        } finally {
            // Always save the run record, even on failure (for audit trail)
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

    // ======================== ENRICHMENT-ONLY ENDPOINTS ========================

    /** Enrich all fixtures for a date (events + stats) without re-syncing base fixture data. */
    @PostMapping("/enrich")
    public FixtureEnrichmentService.BulkEnrichResult enrichByDate(
            @RequestParam LocalDate date,
            @RequestParam(required = false) Integer league,
            @RequestParam(required = false) Integer season
    ) {
        return enrich.enrichByDate(date, league, season);
    }

    /** Enrich a single fixture (events + stats). */
    @PostMapping("/{id}/enrich")
    public Map<String, Object> enrichFixture(@PathVariable long id) {
        int events = eventSync.syncEvents(id);
        int stats = statSync.syncStats(id);
        return Map.of("fixtureId", id, "eventsUpserted", events, "statsUpserted", stats);
    }

    /** Re-sync events for a single fixture from the external API. */
    @PostMapping("/{id}/events/sync")
    public Map<String, Object> syncEvents(@PathVariable long id) {
        int count = eventSync.syncEvents(id);
        return Map.of("fixtureId", id, "eventsUpserted", count);
    }

    /** Re-sync team stats for a single fixture from the external API. */
    @PostMapping("/{id}/stats/sync")
    public Map<String, Object> syncStats(@PathVariable long id) {
        int count = statSync.syncStats(id);
        return Map.of("fixtureId", id, "statsUpserted", count);
    }

    // ======================== RESPONSE DTOs ========================

    public record BulkSyncAndEnrichResult(
            LocalDate date, Integer league, Integer season, String timezone,
            int fixturesUpserted, int fixturesEnriched, int eventsUpserted, int statsUpserted
    ) {}

    public record RangeSyncResult(
            LocalDate fromDate, LocalDate toDate, Integer league, Integer season, String timezone,
            int daysProcessed, int fixturesUpserted, int fixturesEnriched, int eventsUpserted, int statsUpserted
    ) {}
}