package jkc17.refbias.backend.ingest;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;

import java.time.LocalDate;

@Component
public class ApiSportsClient {

    private final RestClient restClient;

    public ApiSportsClient(
            @Value("${apisports.base-url}") String baseUrl,
            @Value("${apisports.key}") String apiKey
    ) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("Missing APISPORTS_KEY (set env var or apisports.key)");
        }

        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .defaultHeader("x-apisports-key", apiKey)
                .defaultHeader(HttpHeaders.ACCEPT, "application/json")
                .build();
    }

    public JsonNode getFixtureById(long fixtureId) {
        String path = UriComponentsBuilder.fromPath("/fixtures")
                .queryParam("id", fixtureId)
                .build()
                .toUriString();

        return restClient.get()
                .uri(path)
                .retrieve()
                .body(JsonNode.class);
    }

    public JsonNode getFixturesByDate(LocalDate date, Integer league, Integer season, String timezone) {
        var b = UriComponentsBuilder.fromPath("/fixtures")
                .queryParam("date", date.toString());

        if (league != null) b.queryParam("league", league);
        if (season != null) b.queryParam("season", season);
        if (timezone != null && !timezone.isBlank()) b.queryParam("timezone", timezone);

        String path = b.build().toUriString();

        return restClient.get()
                .uri(path)
                .retrieve()
                .body(JsonNode.class);
    }

    public JsonNode getFixtureEvents(long fixtureId) {
        String path = UriComponentsBuilder.fromPath("/fixtures/events")
                .queryParam("fixture", fixtureId)
                .build()
                .toUriString();

        return restClient.get()
                .uri(path)
                .retrieve()
                .body(JsonNode.class);
    }

    public JsonNode getFixtureStatistics(long fixtureId) {
        String path = UriComponentsBuilder.fromPath("/fixtures/statistics")
                .queryParam("fixture", fixtureId)
                .build()
                .toUriString();

        return restClient.get()
                .uri(path)
                .retrieve()
                .body(JsonNode.class);
    }

}
