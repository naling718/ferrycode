package com.naling.lightstream;

import com.jayway.jsonpath.JsonPath;
import com.naling.lightstream.history.HistoryItem;
import com.naling.lightstream.history.HistoryItemRepository;
import com.naling.lightstream.history.HistoryType;
import com.naling.lightstream.service.HistoryService;
import com.naling.lightstream.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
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
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import static io.lettuce.core.XReadArgs.Builder.claim;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
public class HistoryIntegrationTest {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private HistoryItemRepository historyItemRepository;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @Autowired
    private S3Client s3Client;

    @Autowired
    private HistoryService historyService;

    @Value("${lightstream.storage.bucket}")
    private String bucket;

    @BeforeEach
    void setUp() {
        userRepository.deleteAll();
        redisTemplate.delete(redisTemplate.keys("ratelimit:*"));
    }


    @Test
    void historyShowsOwnSharesNewestFirst() throws Exception {
        String alice = registerAndLogin("alice@example.com");
        String bob = registerAndLogin("bob@example.com");

        shareFile(alice, "first.txt");
        shareFile(alice, "second.txt");

        mockMvc.perform(get("/api/v1/me/history").header("Authorization", "Bearer " + alice))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].fileName").value("second.txt"))
                .andExpect(jsonPath("$[0].objectKey").doesNotExist())
                .andExpect(jsonPath("$[1].fileName").value("first.txt"));

        mockMvc.perform(get("/api/v1/me/history").header("Authorization", "Bearer " + bob))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void historyRequiresLogin() throws Exception {
        mockMvc.perform(get("/api/v1/me/history"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loggedInClaimAppearsInClaimersHistoryAsClaimed() throws Exception {
        String alice = registerAndLogin("alice@example.com");
        String bob = registerAndLogin("bob@wxample.com");
        String code = shareFile(alice, "report.pdf");

        claimFile(bob, code);

        mockMvc.perform(get("/api/v1/me/history").header("Authorization", "Bearer " + alice))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].type").value("SHARED"))
                .andExpect(jsonPath("$[0].claimCode").doesNotExist());
        mockMvc.perform(get("/api/v1/me/history").header("Authorization", "Bearer " + bob))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].type").value("CLAIMED"))
                .andExpect(jsonPath("$[0].fileName").value("report.pdf"));
    }

    @Test
    void historyMixesShareAndClaimNewestFirst() throws Exception {
        String alice = registerAndLogin("alice@example.com");
        String bob = registerAndLogin("bob@example.com");
        shareFile(bob, "first.txt");
        String code = shareFile(alice, "from-alice.txt");
        claimFile(bob, code);
        shareFile(bob, "last.txt");

        mockMvc.perform(get("/api/v1/me/history").header("Authorization", "Bearer " + bob))
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].fileName").value("last.txt"))
                .andExpect(jsonPath("$[0].type").value("SHARED"))
                .andExpect(jsonPath("$[1].fileName").value("from-alice.txt"))
                .andExpect(jsonPath("$[1].type").value("CLAIMED"))
                .andExpect(jsonPath("$[2].fileName").value("first.txt"));
    }

    @Test
    void anonymousShareClaimedByLoggedInUserIsInClaimersHistoryOnly() throws Exception {
        String bob = registerAndLogin("bob@example.com");
        String code = shareFile(null, "from-a-library-pc.txt");
        assertEquals(0, historyItemRepository.count());

        claimFile(bob, code);

        mockMvc.perform(get("/api/v1/me/history").header("Authorization", "Bearer " + bob))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].type").value("CLAIMED"))
                .andExpect(jsonPath("$[0].fileName").value("from-a-library-pc.txt"));
    }

    @Test
    void anonymousShareAndClaimNotRecorded() throws Exception {
        claimFile(null, shareFile(null, "note.txt"));
        assertEquals(0, historyItemRepository.count());
    }

    @Test
    void anonymousClaimIsNotRecorded() throws Exception {
        String alice = registerAndLogin("alice@example.com");
        String code = shareFile(alice, "note.txt");

        claimFile(null, code);

        assertEquals(1, historyItemRepository.count());
    }

    @Test
    void claimingOwnShareDoesNotAddSecondItem() throws Exception {
        String alice = registerAndLogin("alice@example.com");
        String code = shareFile(alice, "note.txt");
        claimFile(alice, code);

        List<HistoryItem> items = historyItemRepository.findAll();
        assertEquals(1, items.size());
        assertEquals(HistoryType.SHARED, items.get(0).getType());
    }

    @Test
    void  downLoadClaimedFile() throws Exception {
        String alice = registerAndLogin("alice@example.com");
        String bob = registerAndLogin("bob@example.com");
        claimFile(bob, shareFile(alice, "note.txt"));
        Long bobsItem = historyItemRepository.findAll().stream()
                .filter(item -> item.getType() == HistoryType.CLAIMED).findFirst().orElseThrow().getId();

        MvcResult downloaded = mockMvc.perform(get("/api/v1/me/history/" + bobsItem + "/file")
                    .header("Authorization", "Bearer " + bob))
                .andExpect(request().asyncStarted())
                .andReturn();
        mockMvc.perform(asyncDispatch(downloaded))
                .andExpect(status().isOk())
                .andExpect(content().string("hello"));
    }

    @Test
    void downLoadSharedFile() throws Exception {
        String alice = registerAndLogin("alice@example.com");
        claimFile(null, shareFile(alice, "note.txt"));
        Long id = historyItemRepository.findAll().get(0).getId();

        MvcResult downloaded = mockMvc.perform(get("/api/v1/me/history/" + id + "/file")
                        .header("Authorization", "Bearer " + alice))
                .andExpect(request().asyncStarted())
                .andReturn();
        mockMvc.perform(asyncDispatch(downloaded))
                .andExpect(status().isOk())
                .andExpect(content().string("hello"));
    }

    @Test
    void otherUsersItemLooksLikeItDoesNotExist() throws Exception {
        String alice = registerAndLogin("alice@example.com");
        String bob = registerAndLogin("bob@example.com");
        shareFile(alice, "note.txt");
        Long id = historyItemRepository.findAll().get(0).getId();

        mockMvc.perform(get("/api/v1/me/history/" + id + "/file").header("Authorization", "Bearer " + bob))
                .andExpect(status().isNotFound());
    }

    @Test
    void fileIsKeptUntilTheLastHistoryItemExpires() throws Exception {
        String alice = registerAndLogin("alice@example.com");
        String bob = registerAndLogin("bob@example.com");
        claimFile(bob, shareFile(alice, "note.txt"));
        HistoryItem shared = historyItemRepository.findAll().stream()
                .filter(item -> item.getType() == HistoryType.SHARED).findFirst().orElseThrow();
        String objectKey = shared.getObjectKey();

        // Alice's SHARED item was created first, so it expires first. Bob's CLAIMED item still uses the file.
        assertEquals(1, historyService.deleteExpired(shared.getExpiresAt().plusNanos(1000)));
        s3Client.headObject(r -> r.bucket(bucket).key(objectKey));   // still there: throws if missing

        // Once Bob's item expires too, no row points to the file, so it is deleted.
        assertEquals(1, historyService.deleteExpired(Instant.now().plus(Duration.ofDays(8))));
        assertEquals(0, historyItemRepository.count());
        assertThrows(NoSuchKeyException.class,
                () -> s3Client.headObject(r -> r.bucket(bucket).key(objectKey)));
    }

    // helper methods

    private String registerAndLogin(String email) throws Exception {
        String credentials = "{\"email\":\"" + email + "\",\"password\":\"password123\"}";
        mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(credentials))
                .andExpect(status().isCreated());
        MvcResult login = mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(credentials))
                .andExpect(status().isOk())
                .andReturn();
        return JsonPath.read(login.getResponse().getContentAsString(), "$.accessToken");
    }

    private String shareFile(String token, String fileName) throws Exception {
        MockMultipartFile file = new MockMultipartFile("file", fileName, "text/plain", "hello".getBytes());
        MockMultipartHttpServletRequestBuilder builder = multipart("/api/v1/file/share").file(file);
        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }
        MvcResult shared = mockMvc.perform(builder)
                .andExpect(status().isCreated())
                .andReturn();
        return JsonPath.read(shared.getResponse().getContentAsString(), "$.claimCode");
    }

    private void claimFile(String token, String code) throws Exception{
        MockHttpServletRequestBuilder builder = post("/api/v1/file/claim/" + code);
        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }
        MvcResult claimed = mockMvc.perform(builder).andExpect(request().asyncStarted()).andReturn();
        mockMvc.perform(asyncDispatch(claimed)).andExpect(status().isOk());
    }
}
