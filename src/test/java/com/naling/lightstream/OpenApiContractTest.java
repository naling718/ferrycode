package com.naling.lightstream;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Keeps frontend/openapi.json, the file the frontend types are generated from, in step with the controllers.
 * After changing an endpoint or DTO, regenerate it with:
 *   ./mvnw test -Dtest=OpenApiContractTest -Dopenapi.update=true
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class OpenApiContractTest {

    private static final Path SPEC_FILE = Path.of("frontend", "openapi.json");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void committedSpecMatchesTheControllers() throws Exception {
        String json = mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        JsonNode live = objectMapper.readTree(json);

        if (Boolean.getBoolean("openapi.update")) {
            Files.writeString(SPEC_FILE, objectMapper.writerWithDefaultPrettyPrinter().writeValueAsString(live) + "\n");
            return;
        }

        assertTrue(Files.exists(SPEC_FILE), SPEC_FILE + " is missing. Run: ./mvnw test -Dtest=OpenApiContractTest -Dopenapi.update=true");
        JsonNode committed = objectMapper.readTree(Files.readString(SPEC_FILE));
        // assertTrue rather than assertEquals: on failure, show the fix instead of two copies of the whole spec
        assertTrue(committed.equals(live),
                "The API changed but " + SPEC_FILE + " was not updated. Run: ./mvnw test -Dtest=OpenApiContractTest -Dopenapi.update=true, then npm run gen:api in frontend/");
    }
}
