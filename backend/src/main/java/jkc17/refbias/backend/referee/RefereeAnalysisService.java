package jkc17.refbias.backend.referee;

import jkc17.refbias.backend.fixtures.FixtureRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Service
public class RefereeAnalysisService {

    private final FixtureRepository fixtureRepo;

    public RefereeAnalysisService(FixtureRepository fixtureRepo) {
        this.fixtureRepo = fixtureRepo;
    }

    public List<RefereeStats> stats(
            Long refereeId,
            Integer league,
            Integer season,
            LocalDate fromDate,
            LocalDate toDate,
            Integer limit
    ) {
        int safeLimit = (limit == null) ? 200 : Math.min(Math.max(limit, 1), 1000);

        OffsetDateTime from = (fromDate == null) ? null : fromDate.atStartOfDay().atOffset(ZoneOffset.UTC);
        OffsetDateTime to = (toDate == null) ? null : toDate.plusDays(1).atStartOfDay().atOffset(ZoneOffset.UTC);

        return fixtureRepo.aggregateRefereeStats(refereeId, league, season, from, to, safeLimit)
                .stream()
                .map(this::toDto)
                .toList();
    }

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

                r.getHomeCards(),
                r.getAwayCards(),

                r.getTotalFouls(),
                r.getTotalYellows(),
                r.getTotalReds(),

                r.getTotalCards(),
                r.getCardsPerMatch(),

                r.getPenalties()
        );
    }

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

            BigDecimal homeCards,
            BigDecimal awayCards,

            BigDecimal totalFouls,
            BigDecimal totalYellows,
            BigDecimal totalReds,

            BigDecimal totalCards,
            BigDecimal cardsPerMatch,

            long penalties
    ) {}

}
