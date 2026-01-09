package jkc17.refbias.backend.fixtures;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/fixtures")
public class FixtureController {

    private final FixtureSyncService sync;
    private final FixtureRepository repo;

    private final FixtureBulkSyncService bulk;

    public FixtureController(FixtureSyncService sync, FixtureRepository repo, FixtureBulkSyncService bulk) {
        this.sync = sync;
        this.repo = repo;
        this.bulk = bulk;
    }

    // Pull from API and store in DB
    @PostMapping("/{id}/sync")
    public FixtureEntity sync(@PathVariable long id) {
        return sync.syncFixture(id);
    }

    // Read from DB
    @GetMapping("/{id}")
    public ResponseEntity<FixtureEntity> get(@PathVariable long id) {
        return repo.findById(id).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }

    // List all fixtures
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

    @PostMapping("/sync")
    public FixtureBulkSyncService.BulkSyncResult syncByDate(
            @RequestParam LocalDate date,
            @RequestParam(required = false) Integer league,
            @RequestParam(required = false) Integer season,
            @RequestParam(required = false, defaultValue = "Europe/London") String timezone
    ) {
        return bulk.syncByDate(date, league, season, timezone);
    }
}
