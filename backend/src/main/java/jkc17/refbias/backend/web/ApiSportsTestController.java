package jkc17.refbias.backend.web;

import jkc17.refbias.backend.ingest.ApiSportsClient;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/test")
public class ApiSportsTestController {

    private final ApiSportsClient client;

    public ApiSportsTestController(ApiSportsClient client) {
        this.client = client;
    }

    @GetMapping("/fixture/{id}")
    public JsonNode fixture(@PathVariable long id) {
        return client.getFixtureById(id);
    }
}
