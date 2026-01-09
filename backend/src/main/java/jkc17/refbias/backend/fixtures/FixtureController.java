package jkc17.refbias.backend.fixtures;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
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

    private final FixtureEventSyncService eventSync;
    private final FixtureEventRepository eventRepo;

    private final FixtureStatsSyncService statSync;
    private final FixtureTeamStatRepository statRepo;

    private final FixtureEnrichmentService enrich;

    public FixtureController(
            FixtureSyncService sync,
            FixtureRepository repo,
            FixtureBulkSyncService bulk,
            FixtureEventSyncService eventSync,
            FixtureEventRepository eventRepo,
            FixtureStatsSyncService statSync,
            FixtureTeamStatRepository statRepo,
            FixtureEnrichmentService enrich
    ) {
        this.sync = sync;
        this.repo = repo;
        this.bulk = bulk;
        this.eventSync = eventSync;
        this.eventRepo = eventRepo;
        this.statSync = statSync;
        this.statRepo = statRepo;
        this.enrich = enrich;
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

    // Bulk sync fixtures by date
    @PostMapping("/sync")
    public FixtureBulkSyncService.BulkSyncResult syncByDate(
            @RequestParam LocalDate date,
            @RequestParam(required = false) Integer league,
            @RequestParam(required = false) Integer season,
            @RequestParam(required = false, defaultValue = "Europe/London") String timezone
    ) {
        return bulk.syncByDate(date, league, season, timezone);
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

    @PostMapping("/{id}/enrich")
    public FixtureEnrichmentService.EnrichResult enrichOne(@PathVariable long id) {
        return enrich.enrichFixture(id);
    }

    @PostMapping("/enrich")
    public FixtureEnrichmentService.BulkEnrichResult enrichByDate(
            @RequestParam LocalDate date,
            @RequestParam(required = false) Integer league,
            @RequestParam(required = false) Integer season
    ) {
        return enrich.enrichByDate(date, league, season);
    }
}
