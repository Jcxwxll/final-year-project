package jkc17.refbias.backend.fixtures;

import jakarta.persistence.*;
import org.springframework.data.domain.Persistable;

import java.time.Instant;
import java.time.OffsetDateTime;

@Entity
@Table(name = "fixtures")
public class FixtureEntity implements Persistable<Long> {

    @Id
    @Column(name = "fixture_id")
    private Long fixtureId;

    @Column(name = "referee")
    private String referee;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "kickoff")
    private OffsetDateTime kickoff;

    @Column(name = "league_id")
    private Integer leagueId;

    @Column(name = "season")
    private Integer season;

    @Column(name = "home_team_id")
    private Integer homeTeamId;

    @Column(name = "away_team_id")
    private Integer awayTeamId;

    @Column(name = "home_team_name")
    private String homeTeamName;

    @Column(name = "away_team_name")
    private String awayTeamName;

    @Column(name = "referee_id")
    private Long refereeId;

    @Column(name = "home_score")
    private Integer homeScore;

    @Column(name = "away_score")
    private Integer awayScore;

    /**
     * Tracks whether this entity is new (not yet in the DB).
     * Without this, Spring Data always calls merge() instead of persist()
     * because the @Id is manually assigned, so isNew() would always return false.
     */
    @Transient
    private boolean isNew = true;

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

    /** Call when building an entity that already exists in the DB (for upsert). */
    public void markExisting() {
        this.isNew = false;
    }

    @PrePersist
    @PreUpdate
    void touch() {
        this.updatedAt = Instant.now();
    }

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