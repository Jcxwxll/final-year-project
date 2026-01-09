package jkc17.refbias.backend.fixtures;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FixtureEventRepository extends JpaRepository<FixtureEventEntity, Long> {
    void deleteByFixtureId(long fixtureId);
    List<FixtureEventEntity> findByFixtureIdOrderByElapsedAscExtraAsc(long fixtureId);
}
