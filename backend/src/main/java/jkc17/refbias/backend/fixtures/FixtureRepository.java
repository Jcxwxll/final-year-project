package jkc17.refbias.backend.fixtures;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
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

    @Query("""
        select distinct f.referee
        from FixtureEntity f
        where f.referee is not null and f.referee <> ''
        order by f.referee
        """)
    List<String> findDistinctReferees();

    @Query("select distinct f.season from FixtureEntity f where f.season is not null order by f.season desc")
    List<Integer> findDistinctSeasons();

    interface RefereeAggregateRow {
        Long getRefereeId();
        String getRefereeName();
        long getMatches();

        BigDecimal getHomeFouls();
        BigDecimal getAwayFouls();

        BigDecimal getHomeYellows();
        BigDecimal getAwayYellows();

        BigDecimal getHomeReds();
        BigDecimal getAwayReds();

        BigDecimal getHomeCards();   // yellows+reds
        BigDecimal getAwayCards();   // yellows+reds

        BigDecimal getTotalFouls();
        BigDecimal getTotalYellows();
        BigDecimal getTotalReds();

        BigDecimal getTotalCards();      // total yellows+reds
        BigDecimal getCardsPerMatch();   // totalCards / matches

        long getPenalties();
    }



    @Query(value = """
with stat_side as (
  select
      s.fixture_id,

      sum(case when s.stat_type = 'Fouls' and s.team_id = f.home_team_id
               then coalesce(s.value_number,0) else 0 end) as home_fouls,
      sum(case when s.stat_type = 'Fouls' and s.team_id = f.away_team_id
               then coalesce(s.value_number,0) else 0 end) as away_fouls,

      sum(case when s.stat_type = 'Yellow Cards' and s.team_id = f.home_team_id
               then coalesce(s.value_number,0) else 0 end) as home_yellows,
      sum(case when s.stat_type = 'Yellow Cards' and s.team_id = f.away_team_id
               then coalesce(s.value_number,0) else 0 end) as away_yellows,

      sum(case when s.stat_type = 'Red Cards' and s.team_id = f.home_team_id
               then coalesce(s.value_number,0) else 0 end) as home_reds,
      sum(case when s.stat_type = 'Red Cards' and s.team_id = f.away_team_id
               then coalesce(s.value_number,0) else 0 end) as away_reds

  from fixture_team_stats s
  join fixtures f on f.fixture_id = s.fixture_id
  group by s.fixture_id
),
pen_agg as (
  select fixture_id,
         count(*) filter (where lower(detail) like '%penalty%') as penalties
  from fixture_events
  group by fixture_id
)
select
    r.id as refereeId,
    r.name as refereeName,
    count(*) as matches,

    coalesce(sum(ss.home_fouls),0) as homeFouls,
    coalesce(sum(ss.away_fouls),0) as awayFouls,

    coalesce(sum(ss.home_yellows),0) as homeYellows,
    coalesce(sum(ss.away_yellows),0) as awayYellows,

    coalesce(sum(ss.home_reds),0) as homeReds,
    coalesce(sum(ss.away_reds),0) as awayReds,

    (coalesce(sum(ss.home_yellows),0) + coalesce(sum(ss.home_reds),0)) as homeCards,
    (coalesce(sum(ss.away_yellows),0) + coalesce(sum(ss.away_reds),0)) as awayCards,

    (coalesce(sum(ss.home_fouls),0) + coalesce(sum(ss.away_fouls),0)) as totalFouls,
    (coalesce(sum(ss.home_yellows),0) + coalesce(sum(ss.away_yellows),0)) as totalYellows,
    (coalesce(sum(ss.home_reds),0) + coalesce(sum(ss.away_reds),0)) as totalReds,

    (
      coalesce(sum(ss.home_yellows),0) + coalesce(sum(ss.away_yellows),0) +
      coalesce(sum(ss.home_reds),0)    + coalesce(sum(ss.away_reds),0)
    ) as totalCards,

    (
      (
        coalesce(sum(ss.home_yellows),0) + coalesce(sum(ss.away_yellows),0) +
        coalesce(sum(ss.home_reds),0)    + coalesce(sum(ss.away_reds),0)
      ) / nullif(count(*),0)
    ) as cardsPerMatch,

    coalesce(sum(pa.penalties),0)::bigint as penalties

from fixtures f
join referees r on r.id = f.referee_id
left join stat_side ss on ss.fixture_id = f.fixture_id
left join pen_agg pa on pa.fixture_id = f.fixture_id
where (:refereeId is null or f.referee_id = :refereeId)
  and (:league is null or f.league_id = :league)
  and (:season is null or f.season = :season)
and f.kickoff >= coalesce(cast(:from as timestamptz), '-infinity'::timestamptz)
and f.kickoff <  coalesce(cast(:to   as timestamptz), 'infinity'::timestamptz)
group by r.id, r.name
order by matches desc, r.name asc
limit :limit
""", nativeQuery = true)
    List<RefereeAggregateRow> aggregateRefereeStats(
            @Param("refereeId") Long refereeId,
            @Param("league") Integer league,
            @Param("season") Integer season,
            @Param("from") OffsetDateTime from,
            @Param("to") OffsetDateTime to,
            @Param("limit") int limit
    );


}
