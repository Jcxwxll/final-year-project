package jkc17.refbias.backend.fixtures;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;

public interface FixtureRepository extends JpaRepository<FixtureEntity, Long> {

    List<FixtureEntity> findAllByOrderByUpdatedAtDesc(Pageable pageable);

    List<FixtureEntity> findByUpdatedAtBeforeOrderByUpdatedAtDesc(Instant before, Pageable pageable);
}


