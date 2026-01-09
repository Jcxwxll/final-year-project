package jkc17.refbias.backend.fixtures;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.OffsetDateTime;

@Entity
@Table(name = "fixtures")
public class FixtureEntity {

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
}
