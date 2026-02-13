package jkc17.refbias.backend.referee;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface RefereeRepository extends JpaRepository<RefereeEntity, Long> {
    Optional<RefereeEntity> findByName(String name);

    /**
     * Find potential duplicate groups: referees that share the same last word in their name.
     * Returns all referees whose surname appears more than once, ordered by surname then name.
     */
    @Query(value = """
        with surname as (
          select id, name, country,
                 substring(name from '\\S+$') as last_name,
                 left(name, 1) as first_initial
          from referees
        ),
        dupe_surnames as (
          select last_name
          from surname
          group by last_name
          having count(*) > 1
        )
        select s.id, s.name, s.country,
               (select count(*) from fixtures f where f.referee_id = s.id) as fixture_count
        from surname s
        join dupe_surnames ds on ds.last_name = s.last_name
        order by s.last_name, s.name
        """, nativeQuery = true)
    List<DuplicateRow> findPotentialDuplicates();

    interface DuplicateRow {
        Long getId();
        String getName();
        String getCountry();
        long getFixtureCount();
    }

    /** Reassign all fixtures from one referee to another. */
    @Modifying
    @Query("UPDATE FixtureEntity f SET f.refereeId = :targetId WHERE f.refereeId = :sourceId")
    int reassignFixtures(@Param("sourceId") Long sourceId, @Param("targetId") Long targetId);
}