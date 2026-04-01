package jkc17.refbias.backend.incident;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jkc17.refbias.backend.security.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * REST controller for incident voting and discussion.
 *
 * Endpoints:
 *   GET    /api/incidents/fixture/{fixtureId}           → List incidents for a match
 *   POST   /api/incidents                                → Create a new incident (auth required)
 *   POST   /api/incidents/{id}/vote                      → Cast/update a vote (auth required)
 *   GET    /api/incidents/{id}/comments                  → List comments on an incident
 *   POST   /api/incidents/{id}/comments                  → Add a comment (auth required)
 *   DELETE /api/incidents/{id}                            → Soft-delete incident (admin only)
 *   DELETE /api/incidents/comments/{commentId}            → Soft-delete comment (admin only)
 *
 * Auth model:
 *   - GET endpoints are public (anyone can browse incidents and comments).
 *   - POST endpoints require authentication (must be logged in).
 *   - DELETE endpoints require ADMIN role (moderation).
 */
@RestController
@RequestMapping("/api/incidents")
public class IncidentController {

    private final IncidentService service;
    private final UserRepository userRepo;

    public IncidentController(IncidentService service, UserRepository userRepo) {
        this.service = service;
        this.userRepo = userRepo;
    }

    // ======================== REQUEST DTOs ========================

    public record CreateIncidentRequest(
            Long fixtureId,
            Long eventId,
            @NotBlank @Size(max = 200) String title,
            @Size(max = 1000) String description
    ) {}

    public record VoteRequest(
            @NotBlank String verdict
    ) {}

    public record CommentRequest(
            @NotBlank @Size(max = 2000) String body
    ) {}

    // ======================== INCIDENT ENDPOINTS ========================

    /**
     * List all incidents for a fixture.
     * If the user is authenticated, their own verdict and vote tallies
     * (only after voting) are included in the response.
     */
    @GetMapping("/fixture/{fixtureId}")
    public List<IncidentService.IncidentSummary> listByFixture(@PathVariable Long fixtureId) {
        Long userId = currentUserId();
        return service.listByFixture(fixtureId, userId);
    }

    /** Create a new incident on a fixture. Requires auth. */
    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody CreateIncidentRequest req) {
        Long userId = requireUserId();
        var summary = service.create(
                req.fixtureId(), req.eventId(),
                req.title(), req.description(), userId
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(summary);
    }

    /** Soft-delete an incident. */
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteIncident(@PathVariable Long id) {
        service.deleteIncident(id);
        return ResponseEntity.ok(Map.of("message", "Incident deleted"));
    }

    // ======================== VOTING ENDPOINTS ========================

    /**
     * Cast or update a vote on an incident.
     * Returns the updated incident summary with tallies.
     */
    @PostMapping("/{id}/vote")
    public IncidentService.IncidentSummary vote(
            @PathVariable Long id,
            @Valid @RequestBody VoteRequest req
    ) {
        Long userId = requireUserId();
        return service.vote(id, userId, req.verdict());
    }

    // ======================== COMMENT ENDPOINTS ========================

    /** List comments on an incident (public). */
    @GetMapping("/{id}/comments")
    public List<IncidentService.CommentDto> listComments(@PathVariable Long id) {
        return service.listComments(id);
    }

    /** Add a comment to an incident. Requires auth. */
    @PostMapping("/{id}/comments")
    public ResponseEntity<?> addComment(
            @PathVariable Long id,
            @Valid @RequestBody CommentRequest req
    ) {
        Long userId = requireUserId();
        var comment = service.addComment(id, userId, req.body());
        return ResponseEntity.status(HttpStatus.CREATED).body(comment);
    }

    /** Soft-delete a comment. */
    @DeleteMapping("/comments/{commentId}")
    public ResponseEntity<?> deleteComment(@PathVariable Long commentId) {
        service.deleteComment(commentId);
        return ResponseEntity.ok(Map.of("message", "Comment deleted"));
    }

    // ======================== AUTH HELPERS ========================

    /**
     * Resolve the current users ID
     * Returns null if not authenticated (for public endpoints).
     */
    private Long currentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(auth.getPrincipal())) {
            return null;
        }
        return userRepo.findByUsername(auth.getName())
                .map(u -> u.getId())
                .orElse(null);
    }

    /**
     * Resolve the current user's ID
     * Used by endpoints that require auth.
     */
    private Long requireUserId() {
        Long id = currentUserId();
        if (id == null) {
            throw new RuntimeException("Authentication required");
        }
        return id;
    }
}
