package jkc17.refbias.backend.analysis;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/analysis")
public class AnalysisController {

    private final AnalysisService service;

    public AnalysisController(AnalysisService service) {
        this.service = service;
    }

    /**
     * Example:
     * GET /api/analysis/referees?from=2026-01-01T00:00:00Z&to=2026-02-01T00:00:00Z&league=39&season=2025&limit=50
     */
    @GetMapping("/referees")
    public List<RefereeAnalysisRow> referees(
            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @RequestParam(required = false) Integer league,
            @RequestParam(required = false) Integer season,
            @RequestParam(defaultValue = "50") int limit
    ) {
        int safeLimit = Math.min(Math.max(limit, 1), 200);
        return service.refereeSummary(from, to, league, season, safeLimit);
    }
}
