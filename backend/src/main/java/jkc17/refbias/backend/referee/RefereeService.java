package jkc17.refbias.backend.referee;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service responsible for normalising and deduplicating referee identities.
 *
 * The external API provides referee names in inconsistent formats:
 *   - "Anthony Taylor, England"
 *   - "Anthony Taylor"
 *   - "A. Taylor"
 *   - null / "N/A"
 *
 * This service:
 *   1. Splits the raw string into name + country (on the last ", " delimiter).
 *   2. Looks up the referee by exact name match in the referees table.
 *   3. If found: returns the existing ID (and backfills country if it was previously null).
 *   4. If not found: creates a new referee record and returns the new ID.
 *
 * The name-based matching can create duplicates for referees whose
 * names appear in different forms (e.g. "A. Taylor" vs "Anthony Taylor"). The admin
 * duplicate-merge feature (RefereeAnalysisController.mergeReferees) handles these cases.
 */
@Service
public class RefereeService {

    private final RefereeRepository repo;

    public RefereeService(RefereeRepository repo) {
        this.repo = repo;
    }

    /**
     * Get or create a normalised referee ID from a raw API string.
     *
     * @param rawName The raw referee string from the API (e.g. "Anthony Taylor, England")
     * @return The referee's database ID, or null if the input is null/blank/invalid
     */
    @Transactional
    public Long getOrCreateId(String rawName) {
        if (rawName == null) return null;

        String raw = rawName.trim();
        if (raw.isEmpty()) return null;

        // Split "Name, Country" into separate parts
        RefParts parts = splitNameAndCountry(raw);

        // Find-or-create pattern:
        return repo.findByName(parts.name)
                .map(existing -> {
                    // If we now have country info that was previously missing, backfill it
                    if (parts.country != null && (existing.getCountry() == null || existing.getCountry().isBlank())) {
                        existing.setCountry(parts.country);
                        repo.save(existing);
                    }
                    return existing.getId();
                })
                .orElseGet(() -> {
                    // First time seeing this referee - create a new record
                    RefereeEntity r = new RefereeEntity();
                    r.setName(parts.name);
                    r.setCountry(parts.country);
                    return repo.save(r).getId();
                });
    }

    /**
     * Splits a raw referee string into name and country parts.
     *
     * Examples:
     *   "Anthony Taylor, England" → RefParts("Anthony Taylor", "England")
     *   "Jarred Gillett, Australia" → RefParts("Jarred Gillett", "Australia")
     *   "Anthony Taylor"           → RefParts("Anthony Taylor", null)
     *   "N/A"                      → RefParts(null, null)
     */
    private RefParts splitNameAndCountry(String raw) {
        String s = raw.trim();

        // Filter out known invalid values
        if (s.equalsIgnoreCase("null") || s.equalsIgnoreCase("n/a") || s.equalsIgnoreCase("unknown")) {
            return new RefParts(null, null);
        }

        // Split on the LAST occurrence of ", " to handle names that might contain commas
        int idx = s.lastIndexOf(", ");
        if (idx > 0 && idx < s.length() - 2) {
            String name = s.substring(0, idx).trim();
            String country = s.substring(idx + 2).trim();
            return new RefParts(
                    name.isEmpty() ? null : name,
                    country.isEmpty() ? null : country
            );
        }

        // No comma found - treat the whole string as the name
        return new RefParts(s, null);
    }

    /** Internal record for holding the parsed name/country parts. */
    private record RefParts(String name, String country) {}
}