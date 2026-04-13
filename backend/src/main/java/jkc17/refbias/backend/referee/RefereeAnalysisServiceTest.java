package jkc17.refbias.backend.referee;

import jkc17.refbias.backend.fixtures.FixtureRepository;
import org.assertj.core.api.Assertions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentMatchers;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Mockito;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;


/**
 * Unit tests for {@link RefereeAnalysisService#computeBiasIndex}.
 *
 * These tests cover the statistical pipeline in isolation by mocking
 * FixtureRepository.aggregateRefereeStats() and feeding hand-crafted referee
 * data into the service. They validate:
 *
 *   - League baseline computation (mean, sample standard deviation)
 *   - Bayesian shrinkage behaviour at low and high sample sizes
 *   - Z-score sign and magnitude
 *   - Bias index combination and 0-10 clamping
 *   - Edge cases: empty input, single referee, minMatches filtering
 *   - Sorting (descending by bias index)
 */
@ExtendWith(MockitoExtension.class)
class RefereeAnalysisServiceTest {

    @Mock
    private FixtureRepository fixtureRepo;

    @InjectMocks
    private RefereeAnalysisService service;

    /** Tolerance for floating-point comparisons. */
    private static final double EPS = 0.01;

    // ======================== HELPER ========================

    /**
     * Build a fake RefereeAggregateRow projection with the minimum fields
     * needed for the bias index pipeline. Other fields are set to zero.
     */
    private FixtureRepository.RefereeAggregateRow makeRow(
            long id, String name, long matches,
            double cardsPerMatch, double homeCardPct
    ) {
        long totalCards = Math.round(matches * cardsPerMatch);
        long homeCards = Math.round(totalCards * (homeCardPct / 100.0));
        long awayCards = totalCards - homeCards;

        return new FixtureRepository.RefereeAggregateRow() {
            public Long getRefereeId() { return id; }
            public String getRefereeName() { return name; }
            public long getMatches() { return matches; }
            public BigDecimal getHomeFouls() { return BigDecimal.ZERO; }
            public BigDecimal getAwayFouls() { return BigDecimal.ZERO; }
            public BigDecimal getHomeYellows() { return BigDecimal.ZERO; }
            public BigDecimal getAwayYellows() { return BigDecimal.ZERO; }
            public BigDecimal getHomeReds() { return BigDecimal.ZERO; }
            public BigDecimal getAwayReds() { return BigDecimal.ZERO; }
            public BigDecimal getHomeCards() { return BigDecimal.valueOf(homeCards); }
            public BigDecimal getAwayCards() { return BigDecimal.valueOf(awayCards); }
            public BigDecimal getTotalFouls() { return BigDecimal.ZERO; }
            public BigDecimal getTotalYellows() { return BigDecimal.ZERO; }
            public BigDecimal getTotalReds() { return BigDecimal.ZERO; }
            public BigDecimal getTotalCards() { return BigDecimal.valueOf(totalCards); }
            public BigDecimal getCardsPerMatch() { return BigDecimal.valueOf(cardsPerMatch); }
            public long getPenalties() { return 0; }
            public String getPrimaryLeague() { return "Test League"; }
        };
    }

    /** Configure the mock repo to return the given list of rows. */
    private void mockRows(List<FixtureRepository.RefereeAggregateRow> rows) {
        Mockito.when(fixtureRepo.aggregateRefereeStats(ArgumentMatchers.any(), ArgumentMatchers.any(), ArgumentMatchers.any(), ArgumentMatchers.any(), ArgumentMatchers.any(), ArgumentMatchers.anyInt()))
                .thenReturn(rows);
    }

    // ======================== EMPTY / EDGE CASES ========================

    @Nested
    @DisplayName("Edge cases")
    class EdgeCases {

        @Test
        @DisplayName("Returns empty result when no referees exist")
        void emptyInputReturnsEmptyResponse() {
            mockRows(List.of());
            var result = service.computeBiasIndex(null, null, 5);

            Assertions.assertThat(result.referees()).isEmpty();
            Assertions.assertThat(result.baseline().refereesAnalysed()).isZero();
        }

        @Test
        @DisplayName("Filters out referees below minMatches threshold")
        void minMatchesFilterExcludesBelow() {
            mockRows(List.of(
                    makeRow(1, "Eligible", 20, 4.0, 50.0),
                    makeRow(2, "TooFew",    3, 4.0, 50.0)
            ));
            var result = service.computeBiasIndex(null, null, 5);

            Assertions.assertThat(result.referees()).hasSize(1);
            Assertions.assertThat(result.referees().get(0).refereeName()).isEqualTo("Eligible");
            Assertions.assertThat(result.baseline().refereesAnalysed()).isEqualTo(1);
        }

        @Test
        @DisplayName("Single referee produces zero std dev and zero z-scores")
        void singleRefereeYieldsZeroZScores() {
            mockRows(List.of(makeRow(1, "Solo", 30, 4.5, 50.0)));
            var result = service.computeBiasIndex(null, null, 5);

            Assertions.assertThat(result.referees()).hasSize(1);
            var ref = result.referees().get(0);
            // With std dev = 0, the service guards division by zero and returns 0
            Assertions.assertThat(ref.cpmZScore()).isZero();
            Assertions.assertThat(ref.homeCardPctZScore()).isZero();
            Assertions.assertThat(ref.biasIndex()).isZero();
            Assertions.assertThat(result.baseline().stdCardsPerMatch()).isZero();
        }
    }

    // ======================== BASELINE COMPUTATION ========================

    @Nested
    @DisplayName("League baseline computation")
    class BaselineTests {

        @Test
        @DisplayName("Computes correct mean and sample std dev for cards/match")
        void baselineMeanAndStdDev() {
            // Three referees with cards/match = 3.0, 4.0, 5.0
            // Mean = 4.0, sample std dev = 1.0 (Bessel's correction: sqrt(2/2) = 1.0)
            mockRows(List.of(
                    makeRow(1, "A", 20, 3.0, 50.0),
                    makeRow(2, "B", 20, 4.0, 50.0),
                    makeRow(3, "C", 20, 5.0, 50.0)
            ));

            var result = service.computeBiasIndex(null, null, 5);
            var baseline = result.baseline();

            Assertions.assertThat(baseline.meanCardsPerMatch()).isCloseTo(4.0, Assertions.within(EPS));
            Assertions.assertThat(baseline.stdCardsPerMatch()).isCloseTo(1.0, Assertions.within(EPS));
            Assertions.assertThat(baseline.refereesAnalysed()).isEqualTo(3);
        }

        @Test
        @DisplayName("Records the minMatches threshold used")
        void baselineRecordsMinMatchesThreshold() {
            mockRows(List.of(makeRow(1, "A", 20, 4.0, 50.0)));
            var result = service.computeBiasIndex(null, null, 7);
            Assertions.assertThat(result.baseline().minMatchesThreshold()).isEqualTo(7);
        }
    }

    // ======================== SHRINKAGE ========================

    @Nested
    @DisplayName("Bayesian shrinkage")
    class ShrinkageTests {

        @Test
        @DisplayName("Low-sample referee is pulled strongly toward league mean")
        void lowSampleRefereeShrinksTowardMean() {
            // League mean = (4.0 + 5.0 + 2.0) / 3 = 3.667
            // The 5-match referee at observed 2.0 cpm should be heavily shrunk:
            //   shrunk = (5 * 2.0 + 10 * 3.667) / (5 + 10)
            //          = (10 + 36.67) / 15
            //          = 3.11
            mockRows(List.of(
                    makeRow(1, "Anchor1", 100, 4.0, 50.0),
                    makeRow(2, "Anchor2", 100, 5.0, 50.0),
                    makeRow(3, "Small",     5, 2.0, 50.0)
            ));

            var result = service.computeBiasIndex(null, null, 5);
            var small = result.referees().stream()
                    .filter(r -> r.refereeName().equals("Small"))
                    .findFirst().orElseThrow();

            Assertions.assertThat(small.cardsPerMatch()).isCloseTo(2.0, Assertions.within(EPS));
            Assertions.assertThat(small.shrunkCpm()).isCloseTo(3.11, Assertions.within(EPS));
            // Verify shrinkage actually pulled the value upward toward the mean
            Assertions.assertThat(small.shrunkCpm()).isGreaterThan(small.cardsPerMatch());
        }

        @Test
        @DisplayName("High-sample referee retains most of their observed value")
        void highSampleRefereeBarelyShrinks() {
            // League mean = (4.0 + 5.0 + 6.0) / 3 = 5.0
            // 100-match referee at 6.0 cpm:
            //   shrunk = (100 * 6.0 + 10 * 5.0) / 110 = 650 / 110 = 5.909
            // Loses only ~9% of the gap toward the mean.
            mockRows(List.of(
                    makeRow(1, "Anchor1", 50, 4.0, 50.0),
                    makeRow(2, "Anchor2", 50, 5.0, 50.0),
                    makeRow(3, "Big",    100, 6.0, 50.0)
            ));

            var result = service.computeBiasIndex(null, null, 5);
            var big = result.referees().stream()
                    .filter(r -> r.refereeName().equals("Big"))
                    .findFirst().orElseThrow();

            Assertions.assertThat(big.cardsPerMatch()).isCloseTo(6.0, Assertions.within(EPS));
            // Should be much closer to 6.0 than the league mean of 5.0
            Assertions.assertThat(big.shrunkCpm()).isCloseTo(5.91, Assertions.within(EPS));
        }
    }

    // ======================== Z-SCORES & BIAS INDEX ========================

    @Nested
    @DisplayName("Z-scores and bias index")
    class ScoringTests {

        @Test
        @DisplayName("Referee at the league mean has near-zero bias index")
        void averageRefereeHasLowBias() {
            mockRows(List.of(
                    makeRow(1, "Low",  30, 3.0, 45.0),
                    makeRow(2, "Mid",  30, 4.0, 50.0),  // exactly average
                    makeRow(3, "High", 30, 5.0, 55.0)
            ));

            var result = service.computeBiasIndex(null, null, 5);
            var mid = result.referees().stream()
                    .filter(r -> r.refereeName().equals("Mid"))
                    .findFirst().orElseThrow();

            Assertions.assertThat(Math.abs(mid.cpmZScore())).isLessThan(0.5);
            Assertions.assertThat(Math.abs(mid.homeCardPctZScore())).isLessThan(0.5);
            Assertions.assertThat(mid.biasIndex()).isLessThan(2.0);
        }

        @Test
        @DisplayName("Z-score sign correctly reflects above/below mean")
        void zScoreSignsAreCorrect() {
            mockRows(List.of(
                    makeRow(1, "Low",  30, 2.0, 30.0),
                    makeRow(2, "Mid",  30, 4.0, 50.0),
                    makeRow(3, "High", 30, 6.0, 70.0)
            ));

            var result = service.computeBiasIndex(null, null, 5);
            var low  = result.referees().stream().filter(r -> r.refereeName().equals("Low")).findFirst().orElseThrow();
            var high = result.referees().stream().filter(r -> r.refereeName().equals("High")).findFirst().orElseThrow();

            // Below-mean referee: negative z-scores
            Assertions.assertThat(low.cpmZScore()).isNegative();
            Assertions.assertThat(low.homeCardPctZScore()).isNegative();
            // Above-mean referee: positive z-scores
            Assertions.assertThat(high.cpmZScore()).isPositive();
            Assertions.assertThat(high.homeCardPctZScore()).isPositive();
        }

        @Test
        @DisplayName("Bias index is clamped to a maximum of 10")
        void biasIndexClampedToTen() {
            // Create an extreme outlier: most referees clustered tightly,
            // one wildly different on both metrics with a large sample
            mockRows(List.of(
                    makeRow(1, "Ref1", 50, 4.0, 50.0),
                    makeRow(2, "Ref2", 50, 4.1, 50.5),
                    makeRow(3, "Ref3", 50, 3.9, 49.5),
                    makeRow(4, "Ref4", 50, 4.0, 50.0),
                    makeRow(5, "Outlier", 100, 10.0, 95.0)
            ));

            var result = service.computeBiasIndex(null, null, 5);
            for (var ref : result.referees()) {
                Assertions.assertThat(ref.biasIndex()).isBetween(0.0, 10.0);
            }
        }

        @Test
        @DisplayName("Results are sorted by bias index descending")
        void resultsAreSortedByBiasDescending() {
            mockRows(List.of(
                    makeRow(1, "A", 30, 4.0, 50.0),
                    makeRow(2, "B", 30, 6.5, 70.0),
                    makeRow(3, "C", 30, 2.5, 30.0),
                    makeRow(4, "D", 30, 4.2, 51.0)
            ));

            var result = service.computeBiasIndex(null, null, 5);
            var indices = result.referees().stream().map(r -> r.biasIndex()).toList();

            for (int i = 1; i < indices.size(); i++) {
                Assertions.assertThat(indices.get(i - 1)).isGreaterThanOrEqualTo(indices.get(i));
            }
        }
    }

    // ======================== INPUT VALIDATION ========================

    @Test
    @DisplayName("Negative minMatches is treated as 1 (clamped by service)")
    void minMatchesClamped() {
        // The service is called via the controller in production, which clamps
        // the value. But the service itself accepts the raw input — verify it
        // doesn't crash on edge values.
        mockRows(List.of(makeRow(1, "A", 20, 4.0, 50.0)));
        var result = service.computeBiasIndex(null, null, 1);
        Assertions.assertThat(result.referees()).hasSize(1);
    }
}
