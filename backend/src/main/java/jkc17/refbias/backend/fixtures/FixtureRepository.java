package jkc17.refbias.backend.fixtures;

import jkc17.refbias.backend.analysis.RefereeAnalysisRow;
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


    /**
     * A referee summary across a time range, using:
     * - fixture_events for cards/penalties
     * - fixture_team_stats for fouls
     *
     * Note: this uses native SQL for speed and flexibility.
     */
    @Query(value = """
        with fixtures_in_range as (
            select f.fixture_id, f.referee
            from fixtures f
            where f.kickoff >= :from and f.kickoff < :to
              and (:league is null or f.league_id = :league)
              and (:season is null or f.season = :season)
              and f.referee is not null
        ),
        cards_and_pens as (
            select
                fer.referee as referee,
                count(distinct fer.fixture_id) as match_count,
                sum(case when e.type = 'Card' and e.detail ilike '%yellow%' then 1 else 0 end) as yellow_cards,
                sum(case when e.type = 'Card' and e.detail ilike '%red%' then 1 else 0 end) as red_cards,
                sum(
                    case
                        when e.type = 'Goal' and e.detail ilike '%penalty%' then 1
                        when e.type = 'Var'  and e.detail ilike '%penalty%' then 1
                        else 0
                    end
                ) as penalties
            from fixtures_in_range fer
            left join fixture_events e on e.fixture_id = fer.fixture_id
            group by fer.referee
        ),
        fouls as (
            select
                fer.referee as referee,
                sum(coalesce(s.value_number, 0)) as fouls
            from fixtures_in_range fer
            left join fixture_team_stats s
              on s.fixture_id = fer.fixture_id
             and s.stat_type = 'Fouls'
            group by fer.referee
        )
        select
            c.referee as referee,
            c.match_count as matchCount,
            coalesce(c.yellow_cards, 0) as yellowCards,
            coalesce(c.red_cards, 0) as redCards,
            coalesce(c.penalties, 0) as penalties,
            coalesce(f.fouls, 0) as fouls,
            case when c.match_count > 0 then (coalesce(c.yellow_cards,0)::float / c.match_count) else 0 end as yellowsPerMatch,
            case when c.match_count > 0 then (coalesce(c.red_cards,0)::float / c.match_count) else 0 end as redsPerMatch,
            case when c.match_count > 0 then (coalesce(c.penalties,0)::float / c.match_count) else 0 end as pensPerMatch,
            case when c.match_count > 0 then (coalesce(f.fouls,0)::float / c.match_count) else 0 end as foulsPerMatch
        from cards_and_pens c
        left join fouls f on f.referee = c.referee
        order by c.match_count desc, c.referee asc
        limit :limit
        """, nativeQuery = true)
    List<RefereeAnalysisRow> analyzeReferees(
            @Param("from") Instant from,
            @Param("to") Instant to,
            @Param("league") Integer league,
            @Param("season") Integer season,
            @Param("limit") int limit
    );
}
