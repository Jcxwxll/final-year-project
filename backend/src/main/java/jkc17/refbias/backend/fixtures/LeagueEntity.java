package jkc17.refbias.backend.fixtures;

import jakarta.persistence.*;

@Entity
@Table(name = "leagues")
public class LeagueEntity {

    @Id
    @Column(name = "league_id")
    private Integer leagueId;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "country")
    private String country;

    @Column(name = "logo_url")
    private String logoUrl;

    public Integer getLeagueId() { return leagueId; }
    public void setLeagueId(Integer leagueId) { this.leagueId = leagueId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }

    public String getLogoUrl() { return logoUrl; }
    public void setLogoUrl(String logoUrl) { this.logoUrl = logoUrl; }
}
