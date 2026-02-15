package jkc17.refbias.backend.referee;

import jkc17.refbias.backend.fixtures.FixtureRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

/**
 * Service layer for computing referee analysis statistics.
 *
 * This service acts as a thin adapter between the controller and the heavy SQL query
 * in FixtureRepository.aggregateRefereeStats(). Its responsibilities:
 *
 *   1. Convert LocalDate filter params to OffsetDateTime (UTC) for the SQL query.
 *   2. Apply safe defaults (limit clamping) to prevent abuse.
 *   3. Map the raw database projection (RefereeAggregateRow) to a clean DTO (RefereeStats).
 *
 * The actual statistical computation happens in the native SQL query, which:
 *   - JOINs fixtures -> fixture_team_stats -> fixture_events -> referees
 *   - Uses CTEs to pre-aggregate home/away stats per fixture
 *   - Calculates: total cards, cards per match, home/away splits, fouls, penalties
 *   - Supports filtering by referee, league, season, and date range
 *
 */
@Service
public class RefereeAnalysisService {

    private final FixtureRepository fixtureRepo;

    public RefereeAnalysisService(FixtureRepository fixtureRepo) {
        this.fixtureRepo = fixtureRepo;
    }

    /**
     * Compute aggregated referee statistics with optional filters.
     *
     * @param refereeId  Filter to a single referee (null = all referees)
     * @param league     Filter by league ID (null = all leagues)
     * @param season     Filter by season year (null = all seasons)
     * @param fromDate   Start of date range (null = no lower bound)
     * @param toDate     End of date range (null = no upper bound)
     * @param limit      Max results to return (default 200, max 1000)
     * @return           List of aggregated stats per referee, sorted by matches desc
     */
    public List<RefereeStats> stats(
            Long refereeId,
            Integer league,
            Integer season,
            LocalDate fromDate,
            LocalDate toDate,
            Integer limit
    ) {
        // Clamp the limit to a safe range to prevent overloading the query
        int safeLimit = (limit == null) ? 200 : Math.min(Math.max(limit, 1), 1000);

        // Convert LocalDate filters to OffsetDateTime for the SQL TIMESTAMPTZ comparison
        // Using start-of-day UTC for 'from' and start-of-next-day UTC for 'to' (exclusive upper bound)
        OffsetDateTime from = (fromDate == null) ? null : fromDate.atStartOfDay().atOffset(ZoneOffset.UTC);
        OffsetDateTime to = (toDate == null) ? null : toDate.plusDays(1).atStartOfDay().atOffset(ZoneOffset.UTC);

        // Execute the native SQL aggregate query and map results to DTOs
        return fixtureRepo.aggregateRefereeStats(refereeId, league, season, from, to, safeLimit)
                .stream()
                .map(this::toDto)
                .toList();
    }

    /** Maps a raw database projection row to a clean DTO record. */
    private RefereeStats toDto(FixtureRepository.RefereeAggregateRow r) {
        return new RefereeStats(
                r.getRefereeId(),
                r.getRefereeName(),
                r.getMatches(),

                r.getHomeFouls(),
                r.getAwayFouls(),

                r.getHomeYellows(),
                r.getAwayYellows(),

                r.getHomeReds(),
                r.getAwayReds(),

                r.getHomeCards(),    // homeYellows + homeReds
                r.getAwayCards(),    // awayYellows + awayReds

                r.getTotalFouls(),
                r.getTotalYellows(),
                r.getTotalReds(),

                r.getTotalCards(),   // all yellows + all reds
                r.getCardsPerMatch(),// totalCards / matches

                r.getPenalties()
        );
    }

    /**
     * DTO record representing aggregated referee statistics.
     * Sent as JSON to the frontend for the Referee League Table and detail pages.
     */
    public record RefereeStats(
            Long refereeId,
            String refereeName,
            long matches,

            BigDecimal homeFouls,
            BigDecimal awayFouls,

            BigDecimal homeYellows,
            BigDecimal awayYellows,

            BigDecimal homeReds,
            BigDecimal awayReds,

            BigDecimal homeCards,   // Yellows + reds given to home teams
            BigDecimal awayCards,   // Yellows + reds given to away teams

            BigDecimal totalFouls,
            BigDecimal totalYellows,
            BigDecimal totalReds,

            BigDecimal totalCards,      // Grand total cards across all matches
            BigDecimal cardsPerMatch,   // Average cards per match officiated

            long penalties
    ) {}

}