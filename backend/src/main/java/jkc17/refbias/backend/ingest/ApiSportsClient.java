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

/**
 * HTTP client for the API-Football external data source.
 *
 * Responsibilities:
 *  - Builds and executes GET requests against the v3 Football API.
 *  - Handles rate limiting via two mechanisms:
 *      1. Proactive throttling: enforces a 250ms minimum gap between requests (~240 req/min).
 *      2. Reactive retry: detects HTTP 429 responses AND rate-limit errors embedded in
 *         the JSON body, then waits and retries up to MAX_RETRIES times.
 *  - Returns raw Jackson JsonNode trees so callers (sync services) can extract what they need.
 *
 */
@Component
public class ApiSportsClient {

    private static final Logger log = LoggerFactory.getLogger(ApiSportsClient.class);

    private static final int MAX_RETRIES = 5;
    private static final long RATE_LIMIT_WAIT_MS = 62_000; // Just over 1 minute - the API resets per-minute quotas
    private static final long REQUEST_DELAY_MS = 250;       // 250ms gap = max ~240 requests/min (API allows 300/min)

    private final RestClient restClient;
    private long lastRequestTime = 0; // Timestamp of last sent request, used by throttle()

    /**
     * Constructor builds the RestClient with base URL and API key header.
     * The @Value annotations pull from application.properties, with the env-var APISPORTS_KEY
     */
    public ApiSportsClient(
            @Value("${apisports.base-url}") String baseUrl,
            @Value("${apisports.key}") String apiKey
    ) {
        // Fail-fast: prevent the app starting without a valid API key
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("Missing APISPORTS_KEY (set env var or apisports.key)");
        }

        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .defaultHeader("x-apisports-key", apiKey)       // Auth header required by API-Football
                .defaultHeader(HttpHeaders.ACCEPT, "application/json")
                .build();
    }

    /** Fetch a single fixture by its API-Football fixture ID. */
    public JsonNode getFixtureById(long fixtureId) {
        String path = UriComponentsBuilder.fromPath("/fixtures")
                .queryParam("id", fixtureId)
                .build()
                .toUriString();
        return executeWithRetry(path);
    }

    /** Fetch all fixtures for a given date, optionally filtered by league/season/timezone. */
    public JsonNode getFixturesByDate(LocalDate date, Integer league, Integer season, String timezone) {
        var b = UriComponentsBuilder.fromPath("/fixtures")
                .queryParam("date", date.toString());

        if (league != null) b.queryParam("league", league);
        if (season != null) b.queryParam("season", season);
        if (timezone != null && !timezone.isBlank()) b.queryParam("timezone", timezone);

        return executeWithRetry(b.build().toUriString());
    }

    /** Fetch match events (goals, cards, subs, VAR) for a single fixture. */
    public JsonNode getFixtureEvents(long fixtureId) {
        String path = UriComponentsBuilder.fromPath("/fixtures/events")
                .queryParam("fixture", fixtureId)
                .build()
                .toUriString();
        return executeWithRetry(path);
    }

    /** Fetch team-level statistics (fouls, cards, possession etc.) for a single fixture. */
    public JsonNode getFixtureStatistics(long fixtureId) {
        String path = UriComponentsBuilder.fromPath("/fixtures/statistics")
                .queryParam("fixture", fixtureId)
                .build()
                .toUriString();
        return executeWithRetry(path);
    }

    /**
     * Core request execution
     *  1. Call throttle() to enforce minimum gap between requests.
     *  2. Execute the GET request via RestClient.exchange().
     *  3. If 429 -> parse Retry-After header, sleep, then retry.
     *  4. If 2xx but JSON body contains an "errors.rateLimit" field -> sleep and retry.
     *  5. On success, return the full JSON response tree.
     *  6. After MAX_RETRIES exhausted, throw RuntimeException.
     */
    private JsonNode executeWithRetry(String path) {
        throttle(); // Enforce minimum request spacing

        for (int attempt = 0; attempt <= MAX_RETRIES; attempt++) {
            var response = restClient.get()
                    .uri(path)
                    .exchange((req, res) -> {
                        int status = res.getStatusCode().value();

                        // Handle HTTP 429 Too Many Requests
                        if (status == 429) {
                            long waitMs = parseRetryAfter(res.getHeaders());
                            log.warn("Rate limited (429) on {}. Waiting {}ms before retry.", path, waitMs);
                            sleep(waitMs);
                            return null; // null signals retry needed to the outer loop
                        }

                        // Any other non-2xx is a hard failure
                        if (!res.getStatusCode().is2xxSuccessful()) {
                            String body = new String(res.getBody().readAllBytes());
                            throw new RuntimeException(
                                    "API request failed with status " + status + ": " + body
                            );
                        }

                        return res.bodyTo(JsonNode.class);
                    });

            if (response != null) {
                // Check for rate limit errors in the JSON response body
                JsonNode errors = response.path("errors");
                if (errors.isObject() && errors.has("rateLimit")) {
                    log.warn("Rate limit error in response body for {}. Waiting {}ms before retry.",
                            path, RATE_LIMIT_WAIT_MS);
                    sleep(RATE_LIMIT_WAIT_MS);
                    continue; // Retry request
                }
                return response; // Success - return the JSON tree
            }

            // response was null -> came from the 429 handler, loop will retry
            if (attempt < MAX_RETRIES) {
                log.info("Retrying request to {} (attempt {}/{})", path, attempt + 1, MAX_RETRIES);
            }
        }

        throw new RuntimeException("Exhausted " + MAX_RETRIES + " retries for: " + path);
    }

    /**
     * Proactive throttle: ensures a minimum gap of REQUEST_DELAY_MS (250ms) between
     * any two requests. Synchronized so that even concurrent threads respect a single
     * shared rate limit across the application.
     */
    private synchronized void throttle() {
        long now = System.currentTimeMillis();
        long elapsed = now - lastRequestTime;
        if (elapsed < REQUEST_DELAY_MS) {
            sleep(REQUEST_DELAY_MS - elapsed);
        }
        lastRequestTime = System.currentTimeMillis();
    }

    /**
     * Parse the wait time from rate limit response headers.
     * Tries standard retry after first, then X-RateLimit-Reset then falls back to 1 minute.
     */
    private long parseRetryAfter(HttpHeaders headers) {
        String retryAfter = headers.getFirst("Retry-After");
        if (retryAfter != null) {
            try {
                return Long.parseLong(retryAfter) * 1000;
            } catch (NumberFormatException ignored) {}
        }

        String reset = headers.getFirst("X-RateLimit-Reset");
        if (reset != null) {
            try {
                return Long.parseLong(reset) * 1000;
            } catch (NumberFormatException ignored) {}
        }

        return RATE_LIMIT_WAIT_MS; // Fallback wait just over a minute
    }

    /** Thread-safe sleep utility; re-interrupts the thread if interrupted. */
    private void sleep(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new RuntimeException("Interrupted while waiting for rate limit reset", e);
        }
    }
}