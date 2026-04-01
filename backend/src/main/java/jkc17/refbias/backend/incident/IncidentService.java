package jkc17.refbias.backend.incident;

import jkc17.refbias.backend.security.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Set;

/**
 * Service layer for incidents, votes, and comments.
 *
 * Responsibilities:
 *   - Create incidents tied to a fixture.
 *   - Cast or update a user's vote on an incident (upsert pattern).
 *   - Add/soft-delete comments.
 *   - Assemble incident detail DTOs with vote tallies and comment threads.
 *
 */
@Service
public class IncidentService {

    private static final Set<String> VALID_VERDICTS = Set.of("FAIR", "UNFAIR", "UNSURE");

    private final IncidentRepository incidentRepo;
    private final VoteRepository voteRepo;
    private final CommentRepository commentRepo;
    private final UserRepository userRepo;

    public IncidentService(IncidentRepository incidentRepo, VoteRepository voteRepo,
                           CommentRepository commentRepo, UserRepository userRepo) {
        this.incidentRepo = incidentRepo;
        this.voteRepo = voteRepo;
        this.commentRepo = commentRepo;
        this.userRepo = userRepo;
    }

    // ======================== DTOs ========================

    public record IncidentSummary(
            Long id, Long fixtureId, Long eventId,
            String title, String description,
            String createdByUsername, String createdAt,
            VoteTallyDto voteTally, String userVerdict
    ) {}

    public record VoteTallyDto(long fair, long unfair, long unsure, long total) {}

    public record CommentDto(
            Long id, Long userId, String username,
            String body, String createdAt
    ) {}

    // ======================== INCIDENTS ========================

    /**
     * List all incidents for a fixture, with vote tallies conditionally included.
     *
     * @param fixtureId  The fixture to list incidents for
     * @param userId     The requesting user's ID (null if not authenticated).
     *                   When non-null, the user's own verdict is included and
     *                   vote tallies are revealed only if they have already voted.
     */
    public List<IncidentSummary> listByFixture(Long fixtureId, Long userId) {
        return incidentRepo.findByFixtureIdAndDeletedAtIsNullOrderByCreatedAtDesc(fixtureId)
                .stream()
                .map(inc -> toSummary(inc, userId))
                .toList();
    }

    /** Create a new incident on a fixture. */
    @Transactional
    public IncidentSummary create(Long fixtureId, Long eventId,
                                  String title, String description, Long userId) {
        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException("Incident title is required");
        }

        var incident = new IncidentEntity();
        incident.setFixtureId(fixtureId);
        incident.setEventId(eventId);
        incident.setTitle(title.trim());
        incident.setDescription(description != null ? description.trim() : null);
        incident.setCreatedBy(userId);
        incidentRepo.save(incident);

        return toSummary(incident, userId);
    }

    /** Soft-delete an incident (admin only). */
    @Transactional
    public void deleteIncident(Long incidentId) {
        var incident = incidentRepo.findById(incidentId)
                .orElseThrow(() -> new RuntimeException("Incident not found: " + incidentId));
        incident.setDeletedAt(Instant.now());
        incidentRepo.save(incident);
    }

    // ======================== VOTING ========================

    /**
     * Cast or update a vote on an incident.
     * Uses an upsert pattern: if the user already voted, update; otherwise create.
     * Returns the updated incident summary (with tallies now visible since user has voted).
     */
    @Transactional
    public IncidentSummary vote(Long incidentId, Long userId, String verdict) {
        String upper = verdict.toUpperCase();
        if (!VALID_VERDICTS.contains(upper)) {
            throw new IllegalArgumentException("Verdict must be FAIR, UNFAIR, or UNSURE");
        }

        // Verify the incident exists and is not deleted
        var incident = incidentRepo.findById(incidentId)
                .orElseThrow(() -> new RuntimeException("Incident not found: " + incidentId));
        if (incident.getDeletedAt() != null) {
            throw new IllegalArgumentException("Cannot vote on a deleted incident");
        }

        // Upsert: update existing vote or create a new one
        var existing = voteRepo.findByIncidentIdAndUserId(incidentId, userId);
        if (existing.isPresent()) {
            var vote = existing.get();
            vote.setVerdict(upper);
            voteRepo.save(vote);
        } else {
            var vote = new VoteEntity();
            vote.setIncidentId(incidentId);
            vote.setUserId(userId);
            vote.setVerdict(upper);
            voteRepo.save(vote);
        }

        return toSummary(incident, userId);
    }

    // ======================== COMMENTS ========================

    /** Fetch comments for an incident (visible to everyone). */
    public List<CommentDto> listComments(Long incidentId) {
        return commentRepo.findCommentsWithAuthors(incidentId)
                .stream()
                .map(c -> new CommentDto(
                        c.getId(), c.getUserId(), c.getUsername(),
                        c.getBody(), c.getCreatedAt()
                ))
                .toList();
    }

    /** Add a comment to an incident. */
    @Transactional
    public CommentDto addComment(Long incidentId, Long userId, String body) {
        if (body == null || body.isBlank()) {
            throw new IllegalArgumentException("Comment body is required");
        }

        // Verify the incident exists
        incidentRepo.findById(incidentId)
                .orElseThrow(() -> new RuntimeException("Incident not found: " + incidentId));

        var comment = new CommentEntity();
        comment.setIncidentId(incidentId);
        comment.setUserId(userId);
        comment.setBody(body.trim());
        commentRepo.save(comment);

        var user = userRepo.findById(userId).orElseThrow();
        return new CommentDto(
                comment.getId(), userId, user.getUsername(),
                comment.getBody(), comment.getCreatedAt().toString()
        );
    }

    /** Soft-delete a comment (admin moderation). */
    @Transactional
    public void deleteComment(Long commentId) {
        var comment = commentRepo.findById(commentId)
                .orElseThrow(() -> new RuntimeException("Comment not found: " + commentId));
        comment.setDeletedAt(Instant.now());
        commentRepo.save(comment);
    }

    // ======================== INTERNAL HELPERS ========================

    /**
     * Build an IncidentSummary DTO from an entity.
     *
     * Anti-herding logic:
     *   - If userId is null (unauthenticated) -> no tally, no verdict
     *   - If the user has NOT voted -> include their verdict as null, tally as null
     *   - If the user HAS voted -> include their verdict and reveal the tally
     */
    private IncidentSummary toSummary(IncidentEntity inc, Long userId) {
        String createdByUsername = userRepo.findById(inc.getCreatedBy())
                .map(u -> u.getUsername())
                .orElse("unknown");

        String userVerdict = null;
        VoteTallyDto tallyDto = null;

        if (userId != null) {
            var existingVote = voteRepo.findByIncidentIdAndUserId(inc.getId(), userId);
            userVerdict = existingVote.map(VoteEntity::getVerdict).orElse(null);

            // Only reveal tallies if this user has already voted (anti-herding)
            if (existingVote.isPresent()) {
                var tally = incidentRepo.getVoteTally(inc.getId());
                tallyDto = new VoteTallyDto(
                        tally.getFairCount(), tally.getUnfairCount(),
                        tally.getUnsureCount(), tally.getTotalVotes()
                );
            }
        }

        return new IncidentSummary(
                inc.getId(), inc.getFixtureId(), inc.getEventId(),
                inc.getTitle(), inc.getDescription(),
                createdByUsername, inc.getCreatedAt().toString(),
                tallyDto, userVerdict
        );
    }
}
