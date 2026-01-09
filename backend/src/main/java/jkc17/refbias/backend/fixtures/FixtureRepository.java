package jkc17.refbias.backend.fixtures;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;

public interface FixtureRepository extends JpaRepository<FixtureEntity, Long> {

    List<FixtureEntity> findAllByOrderByUpdatedAtDesc(Pageable pageable);

    List<FixtureEntity> findByUpdatedAtBeforeOrderByUpdatedAtDesc(Instant before, Pageable pageable);

    @Query("""
        select f.fixtureId
        from FixtureEntity f
        where f.kickoff >= :from and f.kickoff < :to
          and (:league is null or f.leagueId = :league)
          and (:season is null or f.season = :season)
    """)
    List<Long> findFixtureIdsByKickoffBetween(
            @Param("from") OffsetDateTime from,
            @Param("to") OffsetDateTime to,
            @Param("league") Integer league,
            @Param("season") Integer season
    );
}
