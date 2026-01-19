package jkc17.refbias.backend.fixtures;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RefereeRepository extends JpaRepository<RefereeEntity, Long> {
    Optional<RefereeEntity> findByName(String name);
}
