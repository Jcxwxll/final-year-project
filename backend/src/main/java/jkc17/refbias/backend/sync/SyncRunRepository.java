package jkc17.refbias.backend.sync;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SyncRunRepository extends JpaRepository<SyncRunEntity, Long> {
    List<SyncRunEntity> findAllByOrderByFinishedAtDesc(Pageable pageable);
}
