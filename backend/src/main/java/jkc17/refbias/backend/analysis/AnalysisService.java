package jkc17.refbias.backend.analysis;

import jkc17.refbias.backend.fixtures.FixtureRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class AnalysisService {

    private final FixtureRepository fixtures;

    public AnalysisService(FixtureRepository fixtures) {
        this.fixtures = fixtures;
    }

    public List<RefereeAnalysisRow> refereeSummary(Instant from, Instant to, Integer league, Integer season, int limit) {
        return fixtures.analyzeReferees(from, to, league, season, limit);
    }
}
