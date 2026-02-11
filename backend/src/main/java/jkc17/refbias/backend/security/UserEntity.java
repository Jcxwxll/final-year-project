package jkc17.refbias.backend.security;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "users")
public class UserEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String username;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String password;

    @Column(nullable = false)
    private String role;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        this.createdAt = Instant.now();
        if (this.role == null) this.role = "USER";
    }

    public Long getId()            { return id; }
    public String getUsername()    { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getEmail()      { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPassword()   { return password; }
    public void setPassword(String password) { this.password = password; }
    public String getRole()       { return role; }
    public void setRole(String role) { this.role = role; }
    public Instant getCreatedAt() { return createdAt; }
}
