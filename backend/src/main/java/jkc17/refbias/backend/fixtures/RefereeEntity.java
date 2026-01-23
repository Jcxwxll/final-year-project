package jkc17.refbias.backend.fixtures;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "referees")
public class RefereeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "name", nullable = false, unique = true)
    private String name;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "country")
    private String country;

    @PrePersist
    void onCreate() {
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }

    public String getName() { return name; }

    public String getCountry() {return country;}

    public void setCountry(String country) {this.country = country;}

    public void setName(String name) { this.name = name; }

    public Instant getCreatedAt() { return createdAt; }
}
