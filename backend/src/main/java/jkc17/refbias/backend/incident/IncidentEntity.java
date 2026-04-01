package jkc17.refbias.backend.incident;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "incidents")
public class IncidentEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "fixture_id", nullable = false)
    private Long fixtureId;

    @Column(name = "event_id")
    private Long eventId;

    @Column(nullable = false)
    private String title;

    @Column
    private String description;

    @Column(name = "created_by", nullable = false)
    private Long createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @PrePersist
    void onCreate() {
        this.createdAt = Instant.now();
    }

    // getters/setters
    public Long getId()                { return id; }
    public Long getFixtureId()         { return fixtureId; }
    public void setFixtureId(Long v)   { this.fixtureId = v; }
    public Long getEventId()           { return eventId; }
    public void setEventId(Long v)     { this.eventId = v; }
    public String getTitle()           { return title; }
    public void setTitle(String v)     { this.title = v; }
    public String getDescription()     { return description; }
    public void setDescription(String v) { this.description = v; }
    public Long getCreatedBy()         { return createdBy; }
    public void setCreatedBy(Long v)   { this.createdBy = v; }
    public Instant getCreatedAt()      { return createdAt; }
    public Instant getDeletedAt()      { return deletedAt; }
    public void setDeletedAt(Instant v) { this.deletedAt = v; }
}
