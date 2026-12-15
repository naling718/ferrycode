package com.naling.lightstream;

import com.jayway.jsonpath.JsonPath;
import com.naling.lightstream.history.HistoryItemRepository;
import com.naling.lightstream.job.OrphanCleanupJob;
import com.naling.lightstream.service.FileStorageService;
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
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

// Milestone 13 against real RustFS and PostgreSQL (Testcontainers).
// Expiry of history rows is covered in HistoryIntegrationTest.fileIsKeptUntilTheLastHistoryItemExpires.
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class CleanupIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private FileStorageService fileStorageService;

    @Autowired
    private HistoryItemRepository historyItemRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private S3Client s3Client;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @Value("${lightstream.storage.bucket}")
    private String bucket;

    @BeforeEach
    void setUp() {
        userRepository.deleteAll();
        redisTemplate.delete(redisTemplate.keys("ratelimit:*"));
    }

    @Test
    void listObjectKeysOlderThanUsesTheCutoff() throws Exception {
        shareFile(null);
        String objectKey = newestObjectKey();

        // A cutoff in the past: the file was uploaded after it, so it is not "older".
        assertFalse(fileStorageService.listObjKeysOlderThan(Instant.now().minus(Duration.ofHours(1))).contains(objectKey));
        // A cutoff in the future: every existing file is older than it.
        assertTrue(fileStorageService.listObjKeysOlderThan(Instant.now().plus(Duration.ofMinutes(1))).contains(objectKey));
    }

    @Test
    void orphanJobDeletesAnonymousFileButKeepsFileInHistory() throws Exception {
        shareFile(null);
        String anonymousKey = newestObjectKey();
        shareFile(registerAndLogin("alice@example.com"));
        String alicesKey = historyItemRepository.findAll().get(0).getObjectKey();

        // A negative max-age puts the cutoff in the future, so every file counts as "old enough".
        OrphanCleanupJob job = new OrphanCleanupJob(fileStorageService, historyItemRepository, Duration.ofMinutes(-1));
        job.deleteOrphanedFiles();

        assertThrows(NoSuchKeyException.class,
                () -> s3Client.headObject(r -> r.bucket(bucket).key(anonymousKey)));
        s3Client.headObject(r -> r.bucket(bucket).key(alicesKey));   // still there: throws if missing
        assertEquals(1, historyItemRepository.count());
    }

    @Test
    void orphanJobKeepsAnonymousFileOnceLoggedInUserClaimedIt() throws Exception {
        String code = shareFile(null);
        String objectKey = newestObjectKey();
        String bob = registerAndLogin("bob@example.com");
        mockMvc.perform(post("/api/v1/file/claim/" + code).header("Authorization", "Bearer " + bob));

        new OrphanCleanupJob(fileStorageService, historyItemRepository, Duration.ofMinutes(-1)).deleteOrphanedFiles();

        // Bob's CLAIMED row now owns the file, so it is not an orphan.
        s3Client.headObject(r -> r.bucket(bucket).key(objectKey));
    }

    private String newestObjectKey() {
        return s3Client.listObjectsV2(r -> r.bucket(bucket)).contents().stream()
                .max((a, b) -> a.lastModified().compareTo(b.lastModified()))
                .orElseThrow()
                .key();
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

    private String shareFile(String token) throws Exception {
        MockMultipartFile file = new MockMultipartFile("file", "notes.txt", "text/plain", "hello".getBytes());
        MockMultipartHttpServletRequestBuilder builder = multipart("/api/v1/file/share").file(file);
        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }
        MvcResult shared = mockMvc.perform(builder).andExpect(status().isCreated()).andReturn();
        return JsonPath.read(shared.getResponse().getContentAsString(), "$.claimCode");
    }
}

