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

    public record RefereeSummary(Long id, String name, String country) {}

    public RefereeAnalysisController(RefereeAnalysisService service, RefereeRepository refereeRepo) {
        this.service = service;
        this.refereeRepo = refereeRepo;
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
