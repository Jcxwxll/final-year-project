package jkc17.refbias.backend.fixtures;

import jakarta.persistence.*;
import java.time.Instant;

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
}
