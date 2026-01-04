package jkc17.refbias.backend.fixtures;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/fixtures")
public class FixtureController {

    private final FixtureSyncService sync;
    private final FixtureRepository repo;

    public FixtureController(FixtureSyncService sync, FixtureRepository repo) {
        this.sync = sync;
        this.repo = repo;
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
    public List<FixtureEntity> list() {
        return repo.findAll();
    }
}
