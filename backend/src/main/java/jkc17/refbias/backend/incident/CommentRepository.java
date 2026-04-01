package jkc17.refbias.backend.incident;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CommentRepository extends JpaRepository<CommentEntity, Long> {

    /**
     * Projection that joins comment data with the author's username.
     * Used by the controller to build the comment thread response.
     */
    interface CommentWithAuthor {
        Long getId();
        Long getIncidentId();
        Long getUserId();
        String getUsername();
        String getBody();
        String getCreatedAt();
    }

    /**
     * Fetch all non-deleted comments for an incident, joined with the users table
     * for the author's username. Ordered chronologically (oldest first).
     */
    @Query(value = """
        SELECT c.id, c.incident_id AS incidentId, c.user_id AS userId,
               u.username, c.body,
               CAST(c.created_at AS TEXT) AS createdAt
        FROM comments c
        JOIN users u ON u.id = c.user_id
        WHERE c.incident_id = :incidentId AND c.deleted_at IS NULL
        ORDER BY c.created_at ASC
        """, nativeQuery = true)
    List<CommentWithAuthor> findCommentsWithAuthors(@Param("incidentId") Long incidentId);
}
