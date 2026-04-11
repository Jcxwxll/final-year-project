package jkc17.refbias.backend.fixtures;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * JPA repository for FixtureEntity with custom native SQL queries for referee analysis.
 */
public interface FixtureRepository extends JpaRepository<FixtureEntity, Long> {

    // --- Simple JPQL queries for fixture listing ---

    List<FixtureEntity> findAllByOrderByUpdatedAtDesc(Pageable pageable);

    List<FixtureEntity> findByUpdatedAtBeforeOrderByUpdatedAtDesc(Instant before, Pageable pageable);

    /**
     * Find fixture IDs within a kickoff date range that have NOT yet been enriched
     * (no events recorded). Used by FixtureEnrichmentService to avoid re-fetching
     * events and stats for fixtures that were already enriched in a previous run.
     *
     * The NOT EXISTS subquery against FixtureEventEntity is the cheap way to detect
     * unenriched fixtures without needing a separate `enriched_at` column.
     */
    @Query("""
        select f.fixtureId
        from FixtureEntity f
        where f.kickoff >= :from and f.kickoff < :to
          and (:league is null or f.leagueId = :league)
          and (:season is null or f.season = :season)
          and not exists (
              select 1 from FixtureEventEntity e where e.fixtureId = f.fixtureId
          )
        """)
    List<Long> findFixtureIdsByKickoffBetween(
            @Param("from") OffsetDateTime from,
            @Param("to") OffsetDateTime to,
            @Param("league") Integer league,
            @Param("season") Integer season
    );

    /** Get all distinct referee name strings (used as a fallback list). */
    @Query("""
        select distinct f.referee
        from FixtureEntity f
        where f.referee is not null and f.referee <> ''
        order by f.referee
        """)
    List<String> findDistinctReferees();

    /** Get all distinct season years present in the data (for filter dropdowns). */
    @Query("select distinct f.season from FixtureEntity f where f.season is not null order by f.season desc")
    List<Integer> findDistinctSeasons();

    // ======================== REFEREE MATCH LIST (per-match stats) ========================

    /**
     * Projection interface for per-match referee data.
     */
    interface RefereeMatchRow {
        Long getFixtureId();
        String getKickoff();
        Integer getLeagueId();
        String getLeagueName();
        Integer getSeason();
        Integer getHomeTeamId();
        String getHomeTeamName();
        Integer getAwayTeamId();
        String getAwayTeamName();
        BigDecimal getHomeFouls();
        BigDecimal getAwayFouls();
        BigDecimal getHomeYellows();
        BigDecimal getAwayYellows();
        BigDecimal getHomeReds();
        BigDecimal getAwayReds();
        long getPenalties();
    }

    /**
     * Fetch all matches officiated by a specific referee, with per-match stats.
     *
     * SQL structure:
     *   1. stat_side CTE: Pivots fixture_team_stats rows into home/away columns per fixture.
     *   2. pen_agg CTE: Counts penalty events per fixture from fixture_events.
     *   3. Outer query: Joins fixtures -> leagues -> stat_side -> pen_agg, filters by referee/league/season/team.
     */
    @Query(value = """
with stat_side as (
  select s.fixture_id,
    sum(case when s.stat_type='Fouls' and s.team_id=f.home_team_id then coalesce(s.value_number,0) else 0 end) as home_fouls,
    sum(case when s.stat_type='Fouls' and s.team_id=f.away_team_id then coalesce(s.value_number,0) else 0 end) as away_fouls,
    sum(case when s.stat_type='Yellow Cards' and s.team_id=f.home_team_id then coalesce(s.value_number,0) else 0 end) as home_yellows,
    sum(case when s.stat_type='Yellow Cards' and s.team_id=f.away_team_id then coalesce(s.value_number,0) else 0 end) as away_yellows,
    sum(case when s.stat_type='Red Cards' and s.team_id=f.home_team_id then coalesce(s.value_number,0) else 0 end) as home_reds,
    sum(case when s.stat_type='Red Cards' and s.team_id=f.away_team_id then coalesce(s.value_number,0) else 0 end) as away_reds
  from fixture_team_stats s join fixtures f on f.fixture_id = s.fixture_id
  group by s.fixture_id
),
pen_agg as (
  select fixture_id, count(*) filter (where lower(detail) like '%penalty%') as penalties
  from fixture_events group by fixture_id
)
select
  f.fixture_id as fixtureId,
  cast(f.kickoff as text) as kickoff,
  f.league_id as leagueId,
  l.name as leagueName,
  f.season,
  f.home_team_id as homeTeamId, f.home_team_name as homeTeamName,
  f.away_team_id as awayTeamId, f.away_team_name as awayTeamName,
  coalesce(ss.home_fouls,0) as homeFouls, coalesce(ss.away_fouls,0) as awayFouls,
  coalesce(ss.home_yellows,0) as homeYellows, coalesce(ss.away_yellows,0) as awayYellows,
  coalesce(ss.home_reds,0) as homeReds, coalesce(ss.away_reds,0) as awayReds,
  coalesce(pa.penalties,0)::bigint as penalties
from fixtures f
left join leagues l on l.league_id = f.league_id
left join stat_side ss on ss.fixture_id = f.fixture_id
left join pen_agg pa on pa.fixture_id = f.fixture_id
where f.referee_id = :refereeId
  and (:league is null or f.league_id = :league)
  and (:season is null or f.season = :season)
  and (:teamId is null or f.home_team_id = :teamId or f.away_team_id = :teamId)
order by f.kickoff desc
limit :limit
""", nativeQuery = true)
    List<RefereeMatchRow> findRefereeMatches(
            @Param("refereeId") Long refereeId,
            @Param("league") Integer league,
            @Param("season") Integer season,
            @Param("teamId") Integer teamId,
            @Param("limit") int limit
    );

    // ======================== PER-TEAM BREAKDOWN ========================

    /**
     * Projection for per-team stats under a specific referee.
     * Shows how many cards/fouls each team received when this referee officiated.
     */
    interface RefereeTeamRow {
        Integer getTeamId();
        String getTeamName();
        long getMatches();
        BigDecimal getFouls();
        BigDecimal getYellows();
        BigDecimal getReds();
        BigDecimal getCards();
        BigDecimal getCardsPerMatch();
        long getPenalties();
    }

    /**
     * Per-team breakdown for a referee.
     *
     * SQL structure:
     *   1. "stat_side" CTE: Aggregates fouls/yellows/reds per fixture per team.
     *   2. "team_fixture" CTE: Unpivots fixtures into (fixture_id, team_id, team_name) rows
     *      - each fixture appears twice (once for home, once for away).
     *   3. Outer query: Joins and aggregates across all fixtures for each team.
     */
    @Query(value = """
with stat_side as (
  select
    s.fixture_id,
    s.team_id,
    sum(case when s.stat_type = 'Fouls' then coalesce(s.value_number,0) else 0 end) as fouls,
    sum(case when s.stat_type = 'Yellow Cards' then coalesce(s.value_number,0) else 0 end) as yellows,
    sum(case when s.stat_type = 'Red Cards' then coalesce(s.value_number,0) else 0 end) as reds
  from fixture_team_stats s
  group by s.fixture_id, s.team_id
),
team_fixture as (
  select f.fixture_id, f.home_team_id as team_id, f.home_team_name as team_name
  from fixtures f where f.referee_id = :refereeId and f.home_team_id is not null
  union all
  select f.fixture_id, f.away_team_id as team_id, f.away_team_name as team_name
  from fixtures f where f.referee_id = :refereeId and f.away_team_id is not null
)
select
  tf.team_id as teamId,
  tf.team_name as teamName,
  count(*)::bigint as matches,
  coalesce(sum(ss.fouls),0) as fouls,
  coalesce(sum(ss.yellows),0) as yellows,
  coalesce(sum(ss.reds),0) as reds,
  (coalesce(sum(ss.yellows),0) + coalesce(sum(ss.reds),0)) as cards,
  case when count(*) > 0 then
    (coalesce(sum(ss.yellows),0) + coalesce(sum(ss.reds),0)) / count(*)
  else 0 end as cardsPerMatch,
  0::bigint as penalties
from team_fixture tf
left join stat_side ss on ss.fixture_id = tf.fixture_id and ss.team_id = tf.team_id
group by tf.team_id, tf.team_name
order by count(*) desc, tf.team_name
""", nativeQuery = true)
    List<RefereeTeamRow> findRefereeTeamBreakdown(@Param("refereeId") Long refereeId);

    // ======================== TEAM OPTIONS (for filter dropdown) ========================

    @Query(value = """
select distinct t.id as teamId, t.name as teamName from (
  select f.home_team_id as id, f.home_team_name as name from fixtures f where f.referee_id = :refereeId
  union
  select f.away_team_id as id, f.away_team_name as name from fixtures f where f.referee_id = :refereeId
) t where t.id is not null order by t.name
""", nativeQuery = true)
    List<TeamOption> findRefereeTeams(@Param("refereeId") Long refereeId);

    interface TeamOption {
        Integer getTeamId();
        String getTeamName();
    }

    // ======================== AGGREGATE REFEREE STATS (the main query) ========================

    /**
     * Projection for the Referee League Table - the most important query in the system.
     * Contains all the metrics displayed in the main table and referee detail pages.
     */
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

        BigDecimal getHomeCards();   // yellows + reds for home teams
        BigDecimal getAwayCards();   // yellows + reds for away teams

        BigDecimal getTotalFouls();
        BigDecimal getTotalYellows();
        BigDecimal getTotalReds();

        BigDecimal getTotalCards();      // grand total cards
        BigDecimal getCardsPerMatch();   // totalCards / matches

        long getPenalties();
        String getPrimaryLeague();
    }

    /**
     * THE MAIN AGGREGATE QUERY - powers the League Table.
     *
     *   1. "stat_side" CTE: For every fixture, pivots team stats into home/away columns
     *      for fouls, yellows, and reds. Uses CASE WHEN to check if the stat belongs
     *      to the home or away team.
     *   2. "pen_agg" CTE: Counts penalty-related events per fixture (from fixture_events
     *      where the detail contains "penalty").
     *   3. Outer query: Joins fixtures → referees → stat_side → pen_agg, then
     *      GROUP BY referee to produce per-referee aggregates.
     *   4. Calculates derived metrics: totalCards, cardsPerMatch (using NULLIF to avoid /0).
     *   5. Supports all filter combinations: referee, league, season, date range.
     *   6. Uses COALESCE extensively to handle NULL stats (fixtures without stat data).
     *
     * Performance note: The date range filter uses a CAST to timestamptz with fallback
     * to -infinity/+infinity, allowing omitted date params to match all rows without
     * needing conditional SQL.
     */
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
    coalesce(sum(pa.penalties),0)::bigint as penalties,
    (
      select l.name from fixtures f2
      left join leagues l on l.league_id = f2.league_id
      where f2.referee_id = r.id and f2.league_id is not null
        and (:league is null or f2.league_id = :league)
        and (:season is null or f2.season = :season)
      group by l.name
      order by count(*) desc, l.name asc
      limit 1
    ) as primaryLeague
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

    // ======================== RECENT MATCHES ========================

    /**
     * Projection for the Recent Matches page.
     * Joins fixture data with league name and referee name, plus card/foul aggregates.
     */
    interface RecentMatchRow {
        Long getFixtureId();
        String getKickoff();
        Integer getLeagueId();
        String getLeagueName();
        Integer getSeason();
        Integer getHomeTeamId();
        String getHomeTeamName();
        Integer getAwayTeamId();
        String getAwayTeamName();
        Integer getHomeScore();
        Integer getAwayScore();
        Long getRefereeId();
        String getRefereeName();
        BigDecimal getHomeYellows();
        BigDecimal getAwayYellows();
        BigDecimal getHomeReds();
        BigDecimal getAwayReds();
    }

    /**
     * Fetch recent matches ordered by kickoff (newest first).
     * Joins leagues and referees tables for display names.
     * Includes per-match card counts from fixture_team_stats.
     * Supports optional league and season filters.
     */
    @Query(value = """
with card_stats as (
  select
    s.fixture_id,
    sum(case when s.stat_type = 'Yellow Cards' and s.team_id = f.home_team_id then coalesce(s.value_number,0) else 0 end) as home_yellows,
    sum(case when s.stat_type = 'Yellow Cards' and s.team_id = f.away_team_id then coalesce(s.value_number,0) else 0 end) as away_yellows,
    sum(case when s.stat_type = 'Red Cards' and s.team_id = f.home_team_id then coalesce(s.value_number,0) else 0 end) as home_reds,
    sum(case when s.stat_type = 'Red Cards' and s.team_id = f.away_team_id then coalesce(s.value_number,0) else 0 end) as away_reds
  from fixture_team_stats s
  join fixtures f on f.fixture_id = s.fixture_id
  group by s.fixture_id
)
select
  f.fixture_id as fixtureId,
  cast(f.kickoff as text) as kickoff,
  f.league_id as leagueId,
  l.name as leagueName,
  f.season,
  f.home_team_id as homeTeamId, f.home_team_name as homeTeamName,
  f.away_team_id as awayTeamId, f.away_team_name as awayTeamName,
  f.home_score as homeScore, f.away_score as awayScore,
  f.referee_id as refereeId, r.name as refereeName,
  coalesce(cs.home_yellows,0) as homeYellows,
  coalesce(cs.away_yellows,0) as awayYellows,
  coalesce(cs.home_reds,0) as homeReds,
  coalesce(cs.away_reds,0) as awayReds
from fixtures f
left join leagues l on l.league_id = f.league_id
left join referees r on r.id = f.referee_id
left join card_stats cs on cs.fixture_id = f.fixture_id
where f.kickoff is not null
  and (:league is null or f.league_id = :league)
  and (:season is null or f.season = :season)
order by f.kickoff desc
limit :limit
""", nativeQuery = true)
    List<RecentMatchRow> findRecentMatches(
            @Param("league") Integer league,
            @Param("season") Integer season,
            @Param("limit") int limit
    );
}