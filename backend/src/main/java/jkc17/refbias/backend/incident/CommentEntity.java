package jkc17.refbias.backend.incident;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "comments")
public class CommentEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "incident_id", nullable = false)
    private Long incidentId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false)
    private String body;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @PrePersist
    void onCreate() {
        this.createdAt = Instant.now();
    }

    // getters/setters
    public Long getId()                 { return id; }
    public Long getIncidentId()         { return incidentId; }
    public void setIncidentId(Long v)   { this.incidentId = v; }
    public Long getUserId()             { return userId; }
    public void setUserId(Long v)       { this.userId = v; }
    public String getBody()             { return body; }
    public void setBody(String v)       { this.body = v; }
    public Instant getCreatedAt()       { return createdAt; }
    public Instant getDeletedAt()       { return deletedAt; }
    public void setDeletedAt(Instant v) { this.deletedAt = v; }
}
