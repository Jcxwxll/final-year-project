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
 * This service acts as a thin adapter between the controller and the SQL query
 * in FixtureRepository.aggregateRefereeStats(). Its responsibilities:
 *
 *   1. Convert LocalDate filter params to OffsetDateTime (UTC) for the SQL query.
 *   2. Apply safe defaults to prevent abuse.
 *   3. Map the raw database projection (RefereeAggregateRow) to a clean DTO (RefereeStats).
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

                r.getPenalties(),
                r.getPrimaryLeague()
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

            long penalties,
            String primaryLeague
    ) {}

    // ======================== BIAS INDEX ========================

    /**
     * Shrinkage strength parameter: the "prior" is worth this many matches.
     *
     * When a referee has officiated fewer matches than SHRINKAGE_K, their stats
     * are pulled substantially toward the league mean. As they accumulate more
     * matches, the shrinkage effect diminishes and their observed stats dominate.
     *
     * k=10 means a referee with 10 matches gets a 50/50 blend of their own stats
     * and the league average. A referee with 100 matches gets ~91% their own stats.
     */
    private static final double SHRINKAGE_K = 10.0;

    /**
     * Compute contextualised bias indices for all referees matching the given filters.
     *
     * Method:
     *   1. Fetch all referee aggregate stats for the filter combination.
     *   2. Filter to referees with a minimum number of matches (for statistical relevance).
     *   3. Compute league-wide baselines: mean and standard deviation for
     *      cards-per-match and home-card-percentage across all qualifying referees.
     *   4. For each referee, apply Bayesian shrinkage to pull small-sample-size
     *      referees toward the league mean.
     *   5. Compute z-scores: how many standard deviations the shrunk value deviates
     *      from the league mean.
     *   6. Combine z-scores into a single bias index (0-10 scale) using Euclidean
     *      distance in z-score space.
     *
     * @param league     Filter by league (null = all leagues — cross-league baseline)
     * @param season     Filter by season (null = all seasons)
     * @param minMatches Minimum matches to include a referee (default 5)
     * @return           List of bias index results, sorted by biasIndex descending
     */
    public BiasIndexResponse computeBiasIndex(Integer league, Integer season, int minMatches) {
        // Step 1: Fetch all referee stats for this league/season
        List<RefereeStats> allStats = stats(null, league, season, null, null, 1000);

        // Step 2: Filter to referees with enough matches
        List<RefereeStats> qualified = allStats.stream()
                .filter(r -> r.matches() >= minMatches)
                .toList();

        if (qualified.isEmpty()) {
            return new BiasIndexResponse(List.of(), new LeagueBaseline(0, 0, 0, 0, 0, 0));
        }

        // Step 3: Compute league-wide baselines
        double[] cpms = qualified.stream()
                .mapToDouble(r -> r.cardsPerMatch().doubleValue())
                .toArray();
        double[] homeCardPcts = qualified.stream()
                .mapToDouble(RefereeAnalysisService::homeCardPct)
                .toArray();

        double meanCpm = mean(cpms);
        double stdCpm = stdDev(cpms, meanCpm);
        double meanHomeCardPct = mean(homeCardPcts);
        double stdHomeCardPct = stdDev(homeCardPcts, meanHomeCardPct);

        var baseline = new LeagueBaseline(
                round2(meanCpm), round2(stdCpm),
                round2(meanHomeCardPct), round2(stdHomeCardPct),
                qualified.size(), minMatches
        );

        // Steps 4-6: Compute per-referee bias index
        List<BiasIndexResult> results = qualified.stream()
                .map(r -> computeForReferee(r, meanCpm, stdCpm, meanHomeCardPct, stdHomeCardPct))
                .sorted((a, b) -> Double.compare(b.biasIndex(), a.biasIndex()))
                .toList();

        return new BiasIndexResponse(results, baseline);
    }

    /**
     * Calc bias index for single referee against league baselines
     *
     * Steps:
     *   1. Apply Bayesian shrinkage to both metrics
     *   2. Compute z-scores against the league mean using shrunk values
     *   3. Combine into a 0-10 index via Euclidean distance
     */
    private BiasIndexResult computeForReferee(
            RefereeStats r,
            double meanCpm, double stdCpm,
            double meanHcp, double stdHcp
    ) {
        double observedCpm = r.cardsPerMatch().doubleValue();
        double observedHcp = homeCardPct(r);
        long n = r.matches();

        // Step 4: Bayesian shrinkage
        // shrunk = (n * observed + k * prior) / (n + k)
        double shrunkCpm = (n * observedCpm + SHRINKAGE_K * meanCpm) / (n + SHRINKAGE_K);
        double shrunkHcp = (n * observedHcp + SHRINKAGE_K * meanHcp) / (n + SHRINKAGE_K);

        // Step 5: Z-scores (using shrunk values, guarding against zero std dev)
        double zCpm = stdCpm > 0 ? (shrunkCpm - meanCpm) / stdCpm : 0;
        double zHcp = stdHcp > 0 ? (shrunkHcp - meanHcp) / stdHcp : 0;

        // Step 6: Combine into 0-10 index
        // Euclidean distance in z-score space, scaled so ~2.5 std devs = 10
        double rawDistance = Math.sqrt(zCpm * zCpm + zHcp * zHcp);
        double biasIndex = Math.min(10.0, rawDistance * 3.0);

        return new BiasIndexResult(
                r.refereeId(), r.refereeName(), n,
                round2(observedCpm), round2(observedHcp),
                round2(shrunkCpm), round2(shrunkHcp),
                round2(zCpm), round2(zHcp),
                round2(biasIndex),
                r.primaryLeague()
        );
    }

    // ======================== BIAS INDEX DTOs ========================

    /**
     * Full bias index response: per-referee results + the league baseline they were computed against.
     */
    public record BiasIndexResponse(
            List<BiasIndexResult> referees,
            LeagueBaseline baseline
    ) {}

    /**
     * Per-referee bias index result.
     *
     * Contains the full statistical pipeline output so the frontend can display
     * any level of detail
     */
    public record BiasIndexResult(
            Long refereeId,
            String refereeName,
            long matches,

            double cardsPerMatch,       // Raw observed cards per match
            double homeCardPct,         // Raw observed % of cards given to home team (0-100)

            double shrunkCpm,           // Cards/match after Bayesian shrinkage toward league mean
            double shrunkHomeCardPct,   // Home card % after Bayesian shrinkage

            double cpmZScore,           // Std devs from league mean (shrunk cards/match)
            double homeCardPctZScore,   // Std devs from league mean (shrunk home card %)

            double biasIndex,           // Combined 0-10 index (higher = more deviant from league norms)
            String primaryLeague        // The league this referee officiates most in (for context/export)
    ) {}

    /**
     * League-wide baseline statistics used as the reference point for bias computation.
     * Sent to the frontend so it can display context alongside individual referee scores.
     */
    public record LeagueBaseline(
            double meanCardsPerMatch,
            double stdCardsPerMatch,
            double meanHomeCardPct,
            double stdHomeCardPct,
            int refereesAnalysed,
            int minMatchesThreshold
    ) {}

    // ======================== MATH HELPERS ========================

    /** Compute the home-card percentage (0-100) for a referee. */
    private static double homeCardPct(RefereeStats r) {
        double home = r.homeCards().doubleValue();
        double away = r.awayCards().doubleValue();
        double total = home + away;
        return total > 0 ? (home / total) * 100.0 : 50.0;
    }

    private static double mean(double[] values) {
        if (values.length == 0) return 0;
        double sum = 0;
        for (double v : values) sum += v;
        return sum / values.length;
    }

    private static double stdDev(double[] values, double mean) {
        if (values.length < 2) return 0;
        double sumSq = 0;
        for (double v : values) sumSq += (v - mean) * (v - mean);
        return Math.sqrt(sumSq / (values.length - 1)); // Sample std dev (Bessel's correction)
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

}