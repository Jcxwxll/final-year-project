package jkc17.refbias.backend.ingest;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;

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
}
