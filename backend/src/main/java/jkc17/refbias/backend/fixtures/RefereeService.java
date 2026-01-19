package jkc17.refbias.backend.fixtures;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RefereeService {

    private final RefereeRepository repo;

    public RefereeService(RefereeRepository repo) {
        this.repo = repo;
    }

    @Transactional
    public Long getOrCreateId(String rawName) {
        if (rawName == null) return null;

        String name = rawName.trim();
        if (name.isEmpty()) return null;

        return repo.findByName(name)
                .map(RefereeEntity::getId)
                .orElseGet(() -> {
                    RefereeEntity r = new RefereeEntity();
                    r.setName(name);
                    return repo.save(r).getId();
                });
    }
}
