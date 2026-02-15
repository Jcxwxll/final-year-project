package jkc17.refbias.backend.fixtures;

import jakarta.persistence.*;
import org.springframework.data.domain.Persistable;

import java.time.Instant;
import java.time.OffsetDateTime;

/**
 * JPA entity representing a single football match (fixture) in the database.
 *
 * Maps to the "fixtures" table, which is the central table in the schema.
 * All other tables (fixture_events, fixture_team_stats) reference this via fixture_id.
 *
 * Key design decisions:
 *
 */
@Entity
@Table(name = "fixtures")
public class FixtureEntity implements Persistable<Long> {

    @Id
    @Column(name = "fixture_id")
    private Long fixtureId;           // API-Football's fixture ID (externally assigned)

    @Column(name = "referee")
    private String referee;            // Raw referee string from API (e.g. "A. Taylor, England")

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;         // Last time this record was synced/updated

    @Column(name = "kickoff")
    private OffsetDateTime kickoff;    // Match kickoff timestamp (with timezone)

    @Column(name = "league_id")
    private Integer leagueId;          // FK to leagues table (e.g. 39 = Premier League)

    @Column(name = "season")
    private Integer season;            // Season start year (e.g. 2024 for 2024/25)

    @Column(name = "home_team_id")
    private Integer homeTeamId;        // API-Football's team ID for the home team

    @Column(name = "away_team_id")
    private Integer awayTeamId;        // API-Football's team ID for the away team

    @Column(name = "home_team_name")
    private String homeTeamName;       // Denormalised home team name for fast queries

    @Column(name = "away_team_name")
    private String awayTeamName;       // Denormalised away team name for fast queries

    @Column(name = "referee_id")
    private Long refereeId;            // FK to normalised referees table

    @Column(name = "home_score")
    private Integer homeScore;         // Final score (null if match hasn't been played)

    @Column(name = "away_score")
    private Integer awayScore;         // Final score (null if match hasn't been played)

    /**
     * Transient flag to control JPA persist vs merge behaviour.
     */
    @Transient
    private boolean isNew = true;

    /** After loading from DB or persisting, the entity is no longer "new". */
    @PostLoad
    @PostPersist
    void markNotNew() {
        this.isNew = false;
    }

    @Override
    public Long getId() {
        return fixtureId;
    }

    @Override
    public boolean isNew() {
        return isNew;
    }

    /** Call when building an entity that already exists in the DB (triggers merge/UPDATE). */
    public void markExisting() {
        this.isNew = false;
    }

    /** Auto-set updatedAt timestamp before every INSERT or UPDATE. */
    @PrePersist
    @PreUpdate
    void touch() {
        this.updatedAt = Instant.now();
    }

    // --- Standard getters/setters ---

    public Long getFixtureId() { return fixtureId; }
    public void setFixtureId(Long fixtureId) { this.fixtureId = fixtureId; }

    public String getReferee() { return referee; }
    public void setReferee(String referee) { this.referee = referee; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    public OffsetDateTime getKickoff() { return kickoff; }
    public void setKickoff(OffsetDateTime kickoff) { this.kickoff = kickoff; }

    public Integer getLeagueId() { return leagueId; }
    public void setLeagueId(Integer leagueId) { this.leagueId = leagueId; }

    public Integer getSeason() { return season; }
    public void setSeason(Integer season) { this.season = season; }

    public Integer getHomeTeamId() { return homeTeamId; }
    public void setHomeTeamId(Integer homeTeamId) { this.homeTeamId = homeTeamId; }

    public Integer getAwayTeamId() { return awayTeamId; }
    public void setAwayTeamId(Integer awayTeamId) { this.awayTeamId = awayTeamId; }

    public String getHomeTeamName() { return homeTeamName; }
    public void setHomeTeamName(String homeTeamName) { this.homeTeamName = homeTeamName; }

    public String getAwayTeamName() { return awayTeamName; }
    public void setAwayTeamName(String awayTeamName) { this.awayTeamName = awayTeamName; }

    public Long getRefereeId() { return refereeId; }
    public void setRefereeId(Long refereeId) { this.refereeId = refereeId; }

    public Integer getHomeScore() { return homeScore; }
    public void setHomeScore(Integer homeScore) { this.homeScore = homeScore; }

    public Integer getAwayScore() { return awayScore; }
    public void setAwayScore(Integer awayScore) { this.awayScore = awayScore; }
}