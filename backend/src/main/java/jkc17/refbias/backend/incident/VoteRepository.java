package jkc17.refbias.backend.incident;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface VoteRepository extends JpaRepository<VoteEntity, Long> {

    /** Find an existing vote by this user on this incident (enforces one-vote-per-user). */
    Optional<VoteEntity> findByIncidentIdAndUserId(Long incidentId, Long userId);
}
