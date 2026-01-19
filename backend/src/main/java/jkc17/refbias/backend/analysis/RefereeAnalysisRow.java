package jkc17.refbias.backend.analysis;

public interface RefereeAnalysisRow {
    String getReferee();

    Long getMatchCount();

    Long getYellowCards();
    Long getRedCards();
    Long getPenalties();
    Long getFouls();

    Double getYellowsPerMatch();
    Double getRedsPerMatch();
    Double getPensPerMatch();
    Double getFoulsPerMatch();
}
