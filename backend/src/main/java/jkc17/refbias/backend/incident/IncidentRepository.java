package jkc17.refbias.backend.incident;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface IncidentRepository extends JpaRepository<IncidentEntity, Long> {

    /** All non deleted incidents for a fixture, newest first. */
    List<IncidentEntity> findByFixtureIdAndDeletedAtIsNullOrderByCreatedAtDesc(Long fixtureId);

    /**
     * Vote tally projection for a single incident.
     * Returns counts of each verdict (FAIR, UNFAIR, UNSURE) and the total.
     */
    interface VoteTally {
        long getFairCount();
        long getUnfairCount();
        long getUnsureCount();
        long getTotalVotes();
    }

    @Query(value = """
        SELECT
            count(*) FILTER (WHERE verdict = 'FAIR')   AS fairCount,
            count(*) FILTER (WHERE verdict = 'UNFAIR') AS unfairCount,
            count(*) FILTER (WHERE verdict = 'UNSURE') AS unsureCount,
            count(*)                                    AS totalVotes
        FROM votes
        WHERE incident_id = :incidentId
        """, nativeQuery = true)
    VoteTally getVoteTally(@Param("incidentId") Long incidentId);
}
