package com.naling.lightstream;

import com.jayway.jsonpath.JsonPath;
import com.naling.lightstream.history.HistoryItem;
import com.naling.lightstream.history.HistoryItemRepository;
import com.naling.lightstream.history.HistoryType;
import com.naling.lightstream.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
public class ClaimModeIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private HistoryItemRepository historyItemRepository;

    @BeforeEach
    void setUp() {
        userRepository.deleteAll();
        // claims and info calls count toward the claim limit (60 per 5 min): reset it for each test
        redisTemplate.delete(redisTemplate.keys("ratelimit:*"));
    }

    @Test
    void unlimitedCodeCanBeClaimedManyTimes() throws Exception {
        String code = share("UNLIMITED", null);
        for (int i = 0; i < 3; i++) {
            claimAndExpect(code, null, "hello");
        }
    }

    @Test
    void onceCodeWorksOnlyOnce() throws Exception {
        String code = share("ONCE", null);
        claimAndExpect(code, null, "hello");

        mockMvc.perform(post("/api/v1/file/claim/" + code))
                .andExpect(status().isNotFound());
    }

    @Test
    void infoDoesNotUseUpOnceCode() throws Exception {
        String code = share("ONCE", null);

        mockMvc.perform(get("/api/v1/file/claim/" + code))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fileName").value("hello.txt"))
                .andExpect(jsonPath("$.size").value(5))
                .andExpect(jsonPath("$.mode").value("ONCE"));

        claimAndExpect(code, null, "hello");          // still claimable after info
    }

    @Test
    void infoForUnknownCodeReturns404() throws Exception {
        mockMvc.perform(get("/api/v1/file/claim/ZZZZ"))
                .andExpect(status().isNotFound());
    }

    @Test
    void everyLoggedInClaimerOfUnlimitedCodeGetsHistory() throws Exception {
        String code = share("UNLIMITED", null);
        String bob = registerAndLogin("bob@example.com");
        String carol = registerAndLogin("carol@example.com");

        claimAndExpect(code, bob, "hello");
        claimAndExpect(code, carol, "hello");

        List<HistoryItem> items = historyItemRepository.findAll();
        assertEquals(2, items.size());
        assertTrue(items.stream().allMatch(item -> item.getType() == HistoryType.CLAIMED));
    }

    // helper methods

    private String share(String mode, String token) throws Exception {
        MockMultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        MockMultipartHttpServletRequestBuilder builder = multipart("/api/v1/file/share").file(file);
        builder.param("mode", mode);
        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }
        MvcResult shared = mockMvc.perform(builder)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.mode").value(mode))
                .andReturn();
        return JsonPath.read(shared.getResponse().getContentAsString(), "$.claimCode");
    }

    // A claim returns a StreamingResponseBody, written on another thread:
    // step 1 sees "async started", step 2 (asyncDispatch) gives the real status and body.
    private void claimAndExpect(String code, String token, String body) throws Exception {
        MockHttpServletRequestBuilder builder = post("/api/v1/file/claim/" + code);
        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }
        MvcResult claimed = mockMvc.perform(builder)
                .andExpect(request().asyncStarted())
                .andReturn();
        mockMvc.perform(asyncDispatch(claimed))
                .andExpect(status().isOk())
                .andExpect(content().string(body));
    }

    private String registerAndLogin(String email) throws Exception {
        String credentials = "{\"email\":\"" + email + "\",\"password\":\"password123\"}";
        mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(credentials))
                .andExpect(status().isCreated());
        MvcResult login = mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(credentials))
                .andExpect(status().isOk())
                .andReturn();
        return JsonPath.read(login.getResponse().getContentAsString(), "$.accessToken");
    }
}
