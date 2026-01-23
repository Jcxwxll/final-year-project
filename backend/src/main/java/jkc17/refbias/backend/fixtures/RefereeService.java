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

        String raw = rawName.trim();
        if (raw.isEmpty()) return null;

        RefParts parts = splitNameAndCountry(raw);


        return repo.findByName(parts.name)
                .map(existing -> {
                    if (parts.country != null && (existing.getCountry() == null || existing.getCountry().isBlank())) {
                        existing.setCountry(parts.country);
                        repo.save(existing);
                    }
                    return existing.getId();
                })
                .orElseGet(() -> {
                    RefereeEntity r = new RefereeEntity();
                    r.setName(parts.name);
                    r.setCountry(parts.country);
                    return repo.save(r).getId();
                });
    }

    private RefParts splitNameAndCountry(String raw) {
        // Expected examples:
        // "Anthony Taylor, England"
        // "Jarred Gillett, Australia"
        // Sometimes API might return just "Anthony Taylor" or "N/A"

        String s = raw.trim();
        if (s.equalsIgnoreCase("null") || s.equalsIgnoreCase("n/a") || s.equalsIgnoreCase("unknown")) {
            return new RefParts(null, null);
        }

        int idx = s.lastIndexOf(", ");
        if (idx > 0 && idx < s.length() - 2) {
            String name = s.substring(0, idx).trim();
            String country = s.substring(idx + 2).trim();
            return new RefParts(
                    name.isEmpty() ? null : name,
                    country.isEmpty() ? null : country
            );
        }

        return new RefParts(s, null);
    }

    private record RefParts(String name, String country) {}
}
