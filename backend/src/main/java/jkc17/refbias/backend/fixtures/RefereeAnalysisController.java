package jkc17.refbias.backend.fixtures;

import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/referee-analysis")
public class RefereeAnalysisController {

    private final RefereeAnalysisService service;
    private final RefereeRepository refereeRepo;
    private final LeagueRepository leagueRepo;
    private final FixtureRepository fixtureRepo;

    public record RefereeSummary(Long id, String name, String country) {}
    public record LeagueOption(Integer id, String name, String country) {}
    public record SeasonOption(Integer year, String label) {}

    public RefereeAnalysisController(RefereeAnalysisService service, RefereeRepository refereeRepo,
                                      LeagueRepository leagueRepo, FixtureRepository fixtureRepo) {
        this.service = service;
        this.refereeRepo = refereeRepo;
        this.leagueRepo = leagueRepo;
        this.fixtureRepo = fixtureRepo;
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
}
