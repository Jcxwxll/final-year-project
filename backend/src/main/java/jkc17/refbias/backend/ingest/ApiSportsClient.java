package jkc17.refbias.backend.ingest;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;

import java.time.LocalDate;

@Component
public class ApiSportsClient {

    private static final Logger log = LoggerFactory.getLogger(ApiSportsClient.class);

    private static final int MAX_RETRIES = 5;
    private static final long RATE_LIMIT_WAIT_MS = 62_000; // just over 1 minute
    private static final long REQUEST_DELAY_MS = 250;       // 250ms between requests (~240/min max)

    private final RestClient restClient;
    private long lastRequestTime = 0;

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
        return executeWithRetry(path);
    }

    public JsonNode getFixturesByDate(LocalDate date, Integer league, Integer season, String timezone) {
        var b = UriComponentsBuilder.fromPath("/fixtures")
                .queryParam("date", date.toString());

        if (league != null) b.queryParam("league", league);
        if (season != null) b.queryParam("season", season);
        if (timezone != null && !timezone.isBlank()) b.queryParam("timezone", timezone);

        return executeWithRetry(b.build().toUriString());
    }

    public JsonNode getFixtureEvents(long fixtureId) {
        String path = UriComponentsBuilder.fromPath("/fixtures/events")
                .queryParam("fixture", fixtureId)
                .build()
                .toUriString();
        return executeWithRetry(path);
    }

    public JsonNode getFixtureStatistics(long fixtureId) {
        String path = UriComponentsBuilder.fromPath("/fixtures/statistics")
                .queryParam("fixture", fixtureId)
                .build()
                .toUriString();
        return executeWithRetry(path);
    }

    private JsonNode executeWithRetry(String path) {
        throttle();

        for (int attempt = 0; attempt <= MAX_RETRIES; attempt++) {
            var response = restClient.get()
                    .uri(path)
                    .exchange((req, res) -> {
                        int status = res.getStatusCode().value();

                        if (status == 429) {
                            long waitMs = parseRetryAfter(res.getHeaders());
                            log.warn("Rate limited (429) on {}. Waiting {}ms before retry.", path, waitMs);
                            sleep(waitMs);
                            return null; // signal to retry
                        }

                        if (!res.getStatusCode().is2xxSuccessful()) {
                            String body = new String(res.getBody().readAllBytes());
                            throw new RuntimeException(
                                    "API request failed with status " + status + ": " + body
                            );
                        }

                        return res.bodyTo(JsonNode.class);
                    });

            if (response != null) {
                // Check for rate limit errors embedded in the JSON response body
                JsonNode errors = response.path("errors");
                if (errors.isObject() && errors.has("rateLimit")) {
                    log.warn("Rate limit error in response body for {}. Waiting {}ms before retry.",
                            path, RATE_LIMIT_WAIT_MS);
                    sleep(RATE_LIMIT_WAIT_MS);
                    continue;
                }
                return response;
            }

            // response was null (429 case) — loop will retry
            if (attempt < MAX_RETRIES) {
                log.info("Retrying request to {} (attempt {}/{})", path, attempt + 1, MAX_RETRIES);
            }
        }

        throw new RuntimeException("Exhausted " + MAX_RETRIES + " retries for: " + path);
    }

    /**
     * Enforce a minimum gap between requests to stay well under the rate limit.
     */
    private synchronized void throttle() {
        long now = System.currentTimeMillis();
        long elapsed = now - lastRequestTime;
        if (elapsed < REQUEST_DELAY_MS) {
            sleep(REQUEST_DELAY_MS - elapsed);
        }
        lastRequestTime = System.currentTimeMillis();
    }

    private long parseRetryAfter(HttpHeaders headers) {
        // Try the standard Retry-After header first
        String retryAfter = headers.getFirst("Retry-After");
        if (retryAfter != null) {
            try {
                return Long.parseLong(retryAfter) * 1000;
            } catch (NumberFormatException ignored) {}
        }

        // Try X-RateLimit-Reset (seconds until reset)
        String reset = headers.getFirst("X-RateLimit-Reset");
        if (reset != null) {
            try {
                return Long.parseLong(reset) * 1000;
            } catch (NumberFormatException ignored) {}
        }

        // Fallback: wait just over a minute
        return RATE_LIMIT_WAIT_MS;
    }

    private void sleep(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new RuntimeException("Interrupted while waiting for rate limit reset", e);
        }
    }
}
