package com.naling.ferrycode;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Starts the app with the production settings and checks that the API docs are not served.
 * The values below stand in for the server's .env. The databases and storage are still the test containers,
 * and the storage keys must match the container because the app checks its bucket at start-up.
 */
@SpringBootTest(properties = {
        "POSTGRES_PASSWORD=unused",
        "STORAGE_ENDPOINT=http://localhost:9000",
        "STORAGE_REGION=us-east-1",
        "STORAGE_BUCKET=ferrycode-files",
        "STORAGE_ACCESS_KEY=ferrycode",
        "STORAGE_SECRET_KEY=ferrycode-secret",
        "JWT_SECRET=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "CORS_ALLOWED_ORIGINS=https://ferrycode.app"
})
@AutoConfigureMockMvc
@ActiveProfiles("prod")
@Import(TestcontainersConfiguration.class)
class ProdApiDocsDisabledTest {

    @Autowired
    private MockMvc mockMvc;

    @ParameterizedTest
    @ValueSource(strings = {"/v3/api-docs", "/v3/api-docs.yaml", "/v3/api-docs/swagger-config", "/swagger-ui.html", "/swagger-ui/index.html"})
    void apiDocsAreNotServed(String path) throws Exception {
        mockMvc.perform(get(path)).andExpect(status().is4xxClientError());
    }
}
