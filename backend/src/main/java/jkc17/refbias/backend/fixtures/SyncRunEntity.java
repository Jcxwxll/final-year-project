package jkc17.refbias.backend.fixtures;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "sync_runs")
public class SyncRunEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "from_date", nullable = false)
    private LocalDate fromDate;

    @Column(name = "to_date", nullable = false)
    private LocalDate toDate;

    @Column(name = "league_id")
    private Integer leagueId;

    @Column(name = "season")
    private Integer season;

    @Column(name = "days_processed", nullable = false)
    private int daysProcessed;

    @Column(name = "fixtures_upserted", nullable = false)
    private int fixturesUpserted;

    @Column(name = "fixtures_enriched", nullable = false)
    private int fixturesEnriched;

    @Column(name = "events_upserted", nullable = false)
    private int eventsUpserted;

    @Column(name = "stats_upserted", nullable = false)
    private int statsUpserted;

    @Column(name = "status", nullable = false)
    private String status = "SUCCESS";

    @Column(name = "error_message")
    private String errorMessage;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "finished_at", nullable = false)
    private Instant finishedAt;

    @Column(name = "triggered_by")
    private String triggeredBy;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public LocalDate getFromDate() { return fromDate; }
    public void setFromDate(LocalDate fromDate) { this.fromDate = fromDate; }

    public LocalDate getToDate() { return toDate; }
    public void setToDate(LocalDate toDate) { this.toDate = toDate; }

    public Integer getLeagueId() { return leagueId; }
    public void setLeagueId(Integer leagueId) { this.leagueId = leagueId; }

    public Integer getSeason() { return season; }
    public void setSeason(Integer season) { this.season = season; }

    public int getDaysProcessed() { return daysProcessed; }
    public void setDaysProcessed(int daysProcessed) { this.daysProcessed = daysProcessed; }

    public int getFixturesUpserted() { return fixturesUpserted; }
    public void setFixturesUpserted(int fixturesUpserted) { this.fixturesUpserted = fixturesUpserted; }

    public int getFixturesEnriched() { return fixturesEnriched; }
    public void setFixturesEnriched(int fixturesEnriched) { this.fixturesEnriched = fixturesEnriched; }

    public int getEventsUpserted() { return eventsUpserted; }
    public void setEventsUpserted(int eventsUpserted) { this.eventsUpserted = eventsUpserted; }

    public int getStatsUpserted() { return statsUpserted; }
    public void setStatsUpserted(int statsUpserted) { this.statsUpserted = statsUpserted; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getErrorMessage() { return errorMessage; }
    public void setErrorMessage(String errorMessage) { this.errorMessage = errorMessage; }

    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }

    public Instant getFinishedAt() { return finishedAt; }
    public void setFinishedAt(Instant finishedAt) { this.finishedAt = finishedAt; }

    public String getTriggeredBy() { return triggeredBy; }
    public void setTriggeredBy(String triggeredBy) { this.triggeredBy = triggeredBy; }
}
