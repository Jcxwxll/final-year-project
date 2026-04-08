package jkc17.refbias.backend.referee;

import jkc17.refbias.backend.fixtures.*;
import jkc17.refbias.backend.league.LeagueEntity;
import jkc17.refbias.backend.league.LeagueRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * REST controller providing all READ endpoints for the referee analysis frontend.
 *
 *   LOOKUP / FILTER DATA:
 *     GET /api/referee-analysis/leagues      -> Available leagues for filter dropdowns
 *     GET /api/referee-analysis/seasons      -> Available seasons for filter dropdowns
 *     GET /api/referee-analysis/referees     -> List all known referees
 *
 *   AGGREGATED STATISTICS:
 *     GET /api/referee-analysis/stats        -> Referee League Table data (aggregate stats)
 *
 *   INDIVIDUAL REFEREE DETAIL:
 *     GET /api/referee-analysis/referees/{id}            -> Single referee info
 *     GET /api/referee-analysis/referees/{id}/matches    -> Matches officiated (with per-match stats)
 *     GET /api/referee-analysis/referees/{id}/teams      -> Per-team breakdown (cards/fouls per team)
 *     GET /api/referee-analysis/referees/{id}/team-options -> Team list for filter dropdown
 *
 *   MATCH DETAIL:
 *     GET /api/referee-analysis/matches/{fixtureId}      -> Full match detail (events + stats)
 *
 *   ADMIN - DUPLICATE MANAGEMENT:
 *     GET  /api/referee-analysis/duplicates       -> Find potential duplicate referees
 *     POST /api/referee-analysis/merge-referees   -> Merge two referee records
 *
 * All GET endpoints are public (no auth required).
 * POST endpoints (merge) require ADMIN role.
 */
@RestController
@RequestMapping("/api/referee-analysis")
public class RefereeAnalysisController {

    private final RefereeAnalysisService service;
    private final RefereeRepository refereeRepo;
    private final LeagueRepository leagueRepo;
    private final FixtureRepository fixtureRepo;
    private final FixtureEventRepository eventRepo;
    private final FixtureTeamStatRepository statRepo;

    // Simple DTOs for API responses
    public record RefereeSummary(Long id, String name, String country) {}
    public record LeagueOption(Integer id, String name, String country) {}
    public record SeasonOption(Integer year, String label) {}

    public RefereeAnalysisController(RefereeAnalysisService service, RefereeRepository refereeRepo,
                                     LeagueRepository leagueRepo, FixtureRepository fixtureRepo,
                                     FixtureEventRepository eventRepo, FixtureTeamStatRepository statRepo) {
        this.service = service;
        this.refereeRepo = refereeRepo;
        this.leagueRepo = leagueRepo;
        this.fixtureRepo = fixtureRepo;
        this.eventRepo = eventRepo;
        this.statRepo = statRepo;
    }

    // ======================== LOOKUP ENDPOINTS (for filter dropdowns) ========================

    /** Returns all leagues that have been synced, ordered by country then name. */
    @GetMapping("/leagues")
    public List<LeagueOption> leagues() {
        return leagueRepo.findAllOrdered().stream()
                .map(l -> new LeagueOption(l.getLeagueId(), l.getName(), l.getCountry()))
                .toList();
    }

    /** Returns all seasons present in the data */
    @GetMapping("/seasons")
    public List<SeasonOption> seasons() {
        return fixtureRepo.findDistinctSeasons().stream()
                .map(y -> new SeasonOption(y, y + "/" + String.format("%02d", (y + 1) % 100)))
                .toList();
    }

    /** Returns all referees from the normalised referees table. */
    @GetMapping("/referees")
    public List<RefereeSummary> referees() {
        return refereeRepo.findAll().stream()
                .map(r -> new RefereeSummary(r.getId(), r.getName(), r.getCountry()))
                .toList();
    }

    // ======================== STATISTICS ENDPOINT (Referee League Table) ========================

    /**
     * The main endpoint powering the Referee League Table.
     * Delegates to RefereeAnalysisService which runs the heavy aggregate SQL query.
     * All params are optional - omitting them returns all referees across all data.
     */
    @GetMapping("/stats")
    public List<RefereeAnalysisService.RefereeStats> stats(
            @RequestParam(required = false) Long refereeId,
            @RequestParam(required = false) Integer league,
            @RequestParam(required = false) Integer season,
            @RequestParam(required = false) LocalDate fromDate,
            @RequestParam(required = false) LocalDate toDate,
            @RequestParam(required = false) Integer limit
    ) {
        return service.stats(refereeId, league, season, fromDate, toDate, limit);
    }

    // ======================== SINGLE REFEREE DETAIL ========================

    /** Get basic info for a single referee. */
    @GetMapping("/referees/{id}")
    public RefereeSummary referee(@PathVariable Long id) {
        return refereeRepo.findById(id)
                .map(r -> new RefereeSummary(r.getId(), r.getName(), r.getCountry()))
                .orElseThrow(() -> new RuntimeException("Referee not found: " + id));
    }

    // --- Matches officiated by a referee (with per-match card/foul stats) ---

    public record RefereeMatchDto(
            Long fixtureId, String kickoff, Integer leagueId, String leagueName, Integer season,
            Integer homeTeamId, String homeTeamName, Integer awayTeamId, String awayTeamName,
            java.math.BigDecimal homeFouls, java.math.BigDecimal awayFouls,
            java.math.BigDecimal homeYellows, java.math.BigDecimal awayYellows,
            java.math.BigDecimal homeReds, java.math.BigDecimal awayReds,
            long penalties
    ) {}

    /**
     * Returns all matches officiated by a specific referee, with per-match stats.
     * Supports filtering by league, season, and team.
     */
    @GetMapping("/referees/{id}/matches")
    public List<RefereeMatchDto> refereeMatches(
            @PathVariable Long id,
            @RequestParam(required = false) Integer league,
            @RequestParam(required = false) Integer season,
            @RequestParam(required = false) Integer teamId,
            @RequestParam(required = false, defaultValue = "100") Integer limit
    ) {
        int safeLimit = Math.min(Math.max(limit, 1), 500);
        return fixtureRepo.findRefereeMatches(id, league, season, teamId, safeLimit)
                .stream()
                .map(r -> new RefereeMatchDto(
                        r.getFixtureId(), r.getKickoff(), r.getLeagueId(), r.getLeagueName(), r.getSeason(),
                        r.getHomeTeamId(), r.getHomeTeamName(), r.getAwayTeamId(), r.getAwayTeamName(),
                        r.getHomeFouls(), r.getAwayFouls(),
                        r.getHomeYellows(), r.getAwayYellows(),
                        r.getHomeReds(), r.getAwayReds(),
                        r.getPenalties()
                ))
                .toList();
    }

    // --- Per-team breakdown: how this referee treats each team ---

    public record RefereeTeamDto(
            Integer teamId, String teamName, long matches,
            java.math.BigDecimal fouls, java.math.BigDecimal yellows, java.math.BigDecimal reds,
            java.math.BigDecimal cards, java.math.BigDecimal cardsPerMatch, long penalties
    ) {}

    /**
     * Per-team breakdown showing cards/fouls/penalties for each team this referee has officiated.
     */
    @GetMapping("/referees/{id}/teams")
    public List<RefereeTeamDto> refereeTeamBreakdown(@PathVariable Long id) {
        return fixtureRepo.findRefereeTeamBreakdown(id)
                .stream()
                .map(r -> new RefereeTeamDto(
                        r.getTeamId(), r.getTeamName(), r.getMatches(),
                        r.getFouls(), r.getYellows(), r.getReds(),
                        r.getCards(), r.getCardsPerMatch(), r.getPenalties()
                ))
                .toList();
    }

    /** Returns teams this referee has officiated (for the team filter dropdown on RefereePage). */
    public record TeamOptionDto(Integer id, String name) {}

    @GetMapping("/referees/{id}/team-options")
    public List<TeamOptionDto> refereeTeamOptions(@PathVariable Long id) {
        return fixtureRepo.findRefereeTeams(id)
                .stream()
                .map(t -> new TeamOptionDto(t.getTeamId(), t.getTeamName()))
                .toList();
    }

    // ======================== MATCH DETAIL ========================

    public record MatchDetailDto(
            Long fixtureId, String referee, String kickoff,
            Integer leagueId, String leagueName, Integer season,
            Integer homeTeamId, String homeTeamName, Integer awayTeamId, String awayTeamName,
            Integer homeScore, Integer awayScore,
            List<MatchEventDto> events, List<MatchStatDto> stats
    ) {}

    public record MatchEventDto(
            Integer elapsed, Integer extra, Integer teamId,
            String type, String detail, String comments
    ) {}

    public record MatchStatDto(Integer teamId, String statType, String valueText) {}

    /**
     * Full match detail: fixture info + all events + all team stats.
     */
    @GetMapping("/matches/{fixtureId}")
    public MatchDetailDto matchDetail(@PathVariable Long fixtureId) {
        var fixture = fixtureRepo.findById(fixtureId)
                .orElseThrow(() -> new RuntimeException("Fixture not found: " + fixtureId));

        // Look up the league name for display
        String leagueName = null;
        if (fixture.getLeagueId() != null) {
            leagueName = leagueRepo.findById(fixture.getLeagueId())
                    .map(LeagueEntity::getName).orElse(null);
        }

        // Fetch events and stats from their respective tables
        var events = eventRepo.findByFixtureIdOrderByElapsedAscExtraAsc(fixtureId)
                .stream()
                .map(e -> new MatchEventDto(e.getElapsed(), e.getExtra(), e.getTeamId(),
                        e.getType(), e.getDetail(), e.getComments()))
                .toList();

        var stats = statRepo.findByFixtureId(fixtureId)
                .stream()
                .map(s -> new MatchStatDto(s.getTeamId(), s.getStatType(), s.getValueText()))
                .toList();

        return new MatchDetailDto(
                fixture.getFixtureId(), fixture.getReferee(),
                fixture.getKickoff() != null ? fixture.getKickoff().toString() : null,
                fixture.getLeagueId(), leagueName, fixture.getSeason(),
                fixture.getHomeTeamId(), fixture.getHomeTeamName(),
                fixture.getAwayTeamId(), fixture.getAwayTeamName(),
                fixture.getHomeScore(), fixture.getAwayScore(),
                events, stats
        );
    }

    // ======================== RECENT MATCHES ========================

    /**
     * Calculate contextualised bias indices for all referees.
     *
     * Returns per-referee bias scores computed using:
     *   - League wide baselines (mean + std dev for cards/match, home card %)
     *   - Bayesian shrinkage (pulling small-sample referees toward the mean)
     *   - Z-scores (how many std devs from league norms)
     *   - Combined 0-10 bias index
     *
     * Also returns the league baseline stats used for the calculation,
     * so the frontend can display context (e.g. "league avg: 4.1 cards/match").
     */
    @GetMapping("/bias-index")
    public RefereeAnalysisService.BiasIndexResponse biasIndex(
            @RequestParam(required = false) Integer league,
            @RequestParam(required = false) Integer season,
            @RequestParam(required = false, defaultValue = "5") Integer minMatches
    ) {
        int safeMin = Math.max(1, Math.min(minMatches, 50));
        return service.computeBiasIndex(league, season, safeMin);
    }

    public record RecentMatchDto(
            Long fixtureId, String kickoff,
            Integer leagueId, String leagueName, Integer season,
            Integer homeTeamId, String homeTeamName,
            Integer awayTeamId, String awayTeamName,
            Integer homeScore, Integer awayScore,
            Long refereeId, String refereeName,
            java.math.BigDecimal homeYellows, java.math.BigDecimal awayYellows,
            java.math.BigDecimal homeReds, java.math.BigDecimal awayReds
    ) {}

    /**
     * Fetch recent matches ordered by kickoff date (newest first).
     * Powers the Recent Matches page on the frontend.
     * Supports optional league and season filters.
     */
    @GetMapping("/recent-matches")
    public List<RecentMatchDto> recentMatches(
            @RequestParam(required = false) Integer league,
            @RequestParam(required = false) Integer season,
            @RequestParam(required = false, defaultValue = "50") Integer limit
    ) {
        int safeLimit = Math.min(Math.max(limit, 1), 200);
        return fixtureRepo.findRecentMatches(league, season, safeLimit)
                .stream()
                .map(r -> new RecentMatchDto(
                        r.getFixtureId(), r.getKickoff(),
                        r.getLeagueId(), r.getLeagueName(), r.getSeason(),
                        r.getHomeTeamId(), r.getHomeTeamName(),
                        r.getAwayTeamId(), r.getAwayTeamName(),
                        r.getHomeScore(), r.getAwayScore(),
                        r.getRefereeId(), r.getRefereeName(),
                        r.getHomeYellows(), r.getAwayYellows(),
                        r.getHomeReds(), r.getAwayReds()
                ))
                .toList();
    }

    // ======================== ADMIN - DUPLICATE REFEREE MANAGEMENT ========================

    public record DuplicateDto(Long id, String name, String country, long fixtureCount) {}

    /**
     * Find potential duplicate referees by matching surnames.
     * The SQL query extracts the last word of each referee's name and groups by it.
     * Referees sharing a surname are returned as potential duplicates for review.
     */
    @GetMapping("/duplicates")
    public List<DuplicateDto> duplicates() {
        return refereeRepo.findPotentialDuplicates().stream()
                .map(r -> new DuplicateDto(r.getId(), r.getName(), r.getCountry(), r.getFixtureCount()))
                .toList();
    }

    public record MergeRequest(Long sourceId, Long targetId) {}
    public record MergeResult(Long keptId, String keptName, Long removedId, String removedName, int fixturesReassigned) {}

    /**
     * Merge two referee records (admin-only).
     *
     * Reassigns all fixtures from sourceId to targetId, then deletes the source referee.
     * This handles cases where the API provides inconsistent name formats for the same person
     *
     */
    @PostMapping("/merge-referees")
    @Transactional
    public MergeResult mergeReferees(@RequestBody MergeRequest req) {
        if (req.sourceId().equals(req.targetId())) {
            throw new IllegalArgumentException("Cannot merge a referee into itself.");
        }

        var source = refereeRepo.findById(req.sourceId())
                .orElseThrow(() -> new RuntimeException("Source referee not found: " + req.sourceId()));
        var target = refereeRepo.findById(req.targetId())
                .orElseThrow(() -> new RuntimeException("Target referee not found: " + req.targetId()));

        // Preserve country info if the target doesn't have it
        if ((target.getCountry() == null || target.getCountry().isBlank())
                && source.getCountry() != null && !source.getCountry().isBlank()) {
            target.setCountry(source.getCountry());
            refereeRepo.save(target);
        }

        // Reassign all fixtures from source -> target, then delete the source
        int reassigned = refereeRepo.reassignFixtures(req.sourceId(), req.targetId());
        refereeRepo.delete(source);

        return new MergeResult(target.getId(), target.getName(),
                source.getId(), source.getName(), reassigned);
    }
}