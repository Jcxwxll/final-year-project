package jkc17.refbias.backend.fixtures;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface LeagueRepository extends JpaRepository<LeagueEntity, Integer> {

    @Query("SELECT l FROM LeagueEntity l ORDER BY l.country, l.name")
    List<LeagueEntity> findAllOrdered();
}
