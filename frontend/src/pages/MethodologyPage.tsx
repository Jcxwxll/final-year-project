import { BiasDonut } from '../components/RefereeVisuals'

/**
 * MethodologyPage - static documentation explaining how the bias index works.
 *
 * Doubles as user-facing transparency about the statistical method and as
 * source content for the dissertation's methodology chapter.
 *
 * Sections:
 *   1. What the bias index measures
 *   2. The two underlying metrics
 *   3. Bayesian shrinkage (handling small sample sizes)
 *   4. Z-scores against league baselines
 *   5. Combining into a 0-10 index
 *   6. Reading the donut gauge
 *   7. Known limitations
 */

export default function MethodologyPage() {
    return (
        <div className="methodology-page">
            <div className="page-header">
                <h1 className="page-title">Methodology</h1>
                <p className="page-subtitle">
                    How the bias index is calculated, what it does and doesn't capture,
                    and why each design choice was made.
                </p>
            </div>

            {/* ===== SECTION 1: What it measures ===== */}
            <Section title="What the bias index measures">
                <p>
                    The bias index is a single 0-10 score summarising how far a
                    referee's officiating patterns deviate from the norms of the
                    referees they're being compared against. A score near zero means
                    a referee behaves much like their peers; a high score signals
                    a referee whose statistical fingerprint stands out.
                </p>
                <p>
                    "Bias" here is used in the statistical sense - measurable
                    deviation from a baseline - not in the colloquial sense of
                    intentional unfairness. A high bias index is a flag for further
                    investigation, not a damning verdict.
                </p>
            </Section>

            {/* ===== SECTION 2: The two metrics ===== */}
            <Section title="Metrics">
                <p>
                    The index is built from two metrics that are simple, easily
                    explainable, and observable in match data:
                </p>
                <ul>
                    <li>
                        <strong>Cards per match</strong> - the average number of
                        yellow and red cards a referee issues per match. Captures
                        overall strictness or leniency relative to peers.
                    </li>
                    <li>
                        <strong>Home card percentage</strong> - the proportion of
                        cards a referee issues to the home team versus the away team.
                        A balanced referee sits near 50%; deviation in either
                        direction may suggest home or away preference.
                    </li>
                </ul>
                <p>
                    Both metrics are aggregated across all matches the referee
                    has officiated within the active league and season filter.
                </p>
            </Section>

            {/* ===== SECTION 3: Shrinkage ===== */}
            <Section title="Bayesian shrinkage for small sample sizes">
                <p>
                    A referee who has officiated only three matches and given out
                    twelve cards has a raw average of four cards per match - but
                    that figure is unreliable, since it could swing wildly with
                    the next match. To prevent small-sample referees appearing
                    artificially extreme, each metric is "shrunk" toward the league
                    mean using a Bayesian-style weighted average:
                </p>
                <pre className="formula">
{`shrunk_value = (n × observed + k × league_mean) / (n + k)

where  n = number of matches officiated
       k = shrinkage strength (set to 10)`}
                </pre>
                <p>
                    With <code>k = 10</code>, a referee with 10 matches gets a
                    50/50 blend of their own data and the league average. A referee
                    with 100 matches retains roughly 91% of their observed value.
                    This means high-experience referees largely speak for themselves,
                    while inexperienced ones are presumed close to average until
                    proven otherwise - a principled way to handle uncertainty that
                    stops the leaderboard being dominated by random variation.
                </p>
            </Section>

            {/* ===== SECTION 4: Z-scores ===== */}
            <Section title="Z-scores against the league baseline">
                <p>
                    The shrunk values are then converted into <strong>z-scores</strong>:
                    how many standard deviations a referee sits from the league mean.
                </p>
                <pre className="formula">
{`z = (shrunk_value − league_mean) / league_std_dev`}
                </pre>
                <p>
                    A z-score of 0 means the referee is exactly at the league
                    average. A z-score of +1 means they're one standard deviation
                    above; ±2 means two standard deviations away (around the 95th
                    or 5th percentile under a normal distribution); ±3 means three,
                    which is genuinely rare. The standard deviation is computed
                    using Bessel's correction (dividing by n − 1 rather than n)
                    to give an unbiased sample estimate.
                </p>
                <p>
                    On the referee profile page, z-scores are colour-coded:
                    green for ±0–1σ (typical), amber for ±1–2σ (notable), and
                    red for beyond ±2σ (extreme).
                </p>
            </Section>

            {/* ===== SECTION 5: Combining ===== */}
            <Section title="Combining into a 0–10 bias index">
                <p>
                    Two z-scores need to become a single number. The two are
                    combined via Euclidean distance - treating each referee as
                    a point in 2D z-score space, the bias index is their distance
                    from the origin (the league average):
                </p>
                <pre className="formula">
{`bias_index = min(10, √(z_cards² + z_home%²) × 3)`}
                </pre>
                <p>
                    The multiplier of 3 maps roughly 2.5σ combined deviation to
                    the maximum value of 10. The result is clamped so extreme
                    outliers don't escape the scale. Crucially, both metrics
                    contribute equally - a referee can be "biased" by giving
                    unusually many cards, or by giving them unusually unevenly
                    between home and away sides, or both.
                </p>
            </Section>

            {/* ===== SECTION 6: Reading the donut ===== */}
            <Section title="Reading the gauge">
                <p>
                    The bias index is displayed as a circular gauge with a
                    green to red gradient mapped to the score:
                </p>
                <div className="donut-examples">
                    <div className="donut-example">
                        <BiasDonut value={1.5} size={64} />
                        <div className="donut-example-label">Typical</div>
                        <div className="donut-example-detail">Within ±1σ on both metrics</div>
                    </div>
                    <div className="donut-example">
                        <BiasDonut value={5.0} size={64} />
                        <div className="donut-example-label">Notable</div>
                        <div className="donut-example-detail">Roughly 1.5σ combined deviation</div>
                    </div>
                    <div className="donut-example">
                        <BiasDonut value={8.5} size={64} />
                        <div className="donut-example-label">Extreme</div>
                        <div className="donut-example-detail">Beyond 2.5σ combined deviation</div>
                    </div>
                </div>
            </Section>

            {/* ===== SECTION 7: Limitations ===== */}
            <Section title="Known limitations">
                <p>
                    The bias index is intentionally a transparent, simple
                    indicator. It does <em>not</em> account for several known
                    confounding factors that the academic literature on
                    refereeing bias has identified:
                </p>
                <ul>
                    <li>
                        <strong>Team quality</strong> - a referee assigned mostly
                        to disciplined teams will appear lenient regardless of
                        their actual style.
                    </li>
                    <li>
                        <strong>Match importance and game state</strong> - late-stage
                        cup ties and relegation battles produce more cards than
                        mid-season league fixtures.
                    </li>
                    <li>
                        <strong>Stadium and crowd effects</strong> - research
                        has shown that home-team support
                        influences card decisions, but this index treats every
                        match identically.
                    </li>
                    <li>
                        <strong>Style of play</strong> - leagues and individual
                        teams differ in how aggressively they tackle, which directly
                        affects foul and card counts independent of the referee.
                    </li>
                    <li>
                        <strong>Cross-league comparison</strong> - when no league
                        filter is applied, referees from leagues with different
                        baseline disciplinary norms (e.g. La Liga vs Premier League)
                        are pooled into a single comparison group, which can
                        mislead.
                    </li>
                </ul>
                <p>
                    Because of these limitations, the bias index is best used
                    as a starting point for further investigation rather than
                    a definitive verdict. The user voting and discussion features
                    on individual matches exist precisely to provide the
                    contextual judgement that statistics cannot capture.
                </p>
            </Section>

            {/* ===== SECTION 8: Data sources ===== */}
            <Section title="Data sources">
                <p>
                    All match data is sourced from the API-Football external
                    feed, covering fixtures, team statistics (fouls, cards, shots,
                    possession), match events (goals, cards, substitutions, VAR
                    decisions), and referee assignments. The system stores raw
                    payloads alongside a normalised relational schema, allowing
                    the bias computation to run as a single SQL aggregation
                    across the full dataset.
                </p>
            </Section>
        </div>
    )
}

// ======================== HELPER ========================

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="methodology-section">
            <h2>{title}</h2>
            {children}
        </section>
    )
}
