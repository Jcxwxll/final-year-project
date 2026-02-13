package jkc17.refbias.backend.referee;

import jkc17.refbias.backend.fixtures.*;
import jkc17.refbias.backend.league.LeagueEntity;
import jkc17.refbias.backend.league.LeagueRepository;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/referee-analysis")
public class RefereeAnalysisController {

    private final RefereeAnalysisService service;
    private final RefereeRepository refereeRepo;
    private final LeagueRepository leagueRepo;
    private final FixtureRepository fixtureRepo;
    private final FixtureEventRepository eventRepo;
    private final FixtureTeamStatRepository statRepo;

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

    // Available leagues (from synced data)
    @GetMapping("/leagues")
    public List<LeagueOption> leagues() {
        return leagueRepo.findAllOrdered().stream()
                .map(l -> new LeagueOption(l.getLeagueId(), l.getName(), l.getCountry()))
                .toList();
    }

    // Available seasons (from synced data)
    @GetMapping("/seasons")
    public List<SeasonOption> seasons() {
        return fixtureRepo.findDistinctSeasons().stream()
                .map(y -> new SeasonOption(y, y + "/" + String.format("%02d", (y + 1) % 100)))
                .toList();
    }

    // List all referees (from referees table)
    @GetMapping("/referees")
    public List<RefereeSummary> referees() {
        return refereeRepo.findAll().stream()
                .map(r -> new RefereeSummary(r.getId(), r.getName(), r.getCountry()))
                .toList();
    }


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

    // Single referee detail
    @GetMapping("/referees/{id}")
    public RefereeSummary referee(@PathVariable Long id) {
        return refereeRepo.findById(id)
                .map(r -> new RefereeSummary(r.getId(), r.getName(), r.getCountry()))
                .orElseThrow(() -> new RuntimeException("Referee not found: " + id));
    }

    // Matches officiated by a referee
    public record RefereeMatchDto(
            Long fixtureId, String kickoff, Integer leagueId, String leagueName, Integer season,
            Integer homeTeamId, String homeTeamName, Integer awayTeamId, String awayTeamName,
            java.math.BigDecimal homeFouls, java.math.BigDecimal awayFouls,
            java.math.BigDecimal homeYellows, java.math.BigDecimal awayYellows,
            java.math.BigDecimal homeReds, java.math.BigDecimal awayReds,
            long penalties
    ) {}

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

    // Per-team breakdown for a referee
    public record RefereeTeamDto(
            Integer teamId, String teamName, long matches,
            java.math.BigDecimal fouls, java.math.BigDecimal yellows, java.math.BigDecimal reds,
            java.math.BigDecimal cards, java.math.BigDecimal cardsPerMatch, long penalties
    ) {}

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

    // Teams a referee has officiated (for filter dropdown)
    public record TeamOptionDto(Integer id, String name) {}

    @GetMapping("/referees/{id}/team-options")
    public List<TeamOptionDto> refereeTeamOptions(@PathVariable Long id) {
        return fixtureRepo.findRefereeTeams(id)
                .stream()
                .map(t -> new TeamOptionDto(t.getTeamId(), t.getTeamName()))
                .toList();
    }

    // Match detail: fixture + events + stats
    public record MatchDetailDto(
            Long fixtureId, String referee, String kickoff,
            Integer leagueId, String leagueName, Integer season,
            Integer homeTeamId, String homeTeamName, Integer awayTeamId, String awayTeamName,
            List<MatchEventDto> events, List<MatchStatDto> stats
    ) {}

    public record MatchEventDto(
            Integer elapsed, Integer extra, Integer teamId,
            String type, String detail, String comments
    ) {}

    public record MatchStatDto(Integer teamId, String statType, String valueText) {}

    @GetMapping("/matches/{fixtureId}")
    public MatchDetailDto matchDetail(@PathVariable Long fixtureId) {
        var fixture = fixtureRepo.findById(fixtureId)
                .orElseThrow(() -> new RuntimeException("Fixture not found: " + fixtureId));

        String leagueName = null;
        if (fixture.getLeagueId() != null) {
            leagueName = leagueRepo.findById(fixture.getLeagueId())
                    .map(LeagueEntity::getName).orElse(null);
        }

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
                events, stats
        );
    }
}
