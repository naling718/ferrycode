package com.naling.lightstream;

import com.naling.lightstream.exception.UploadQuotaExceededException;
import com.naling.lightstream.service.UploadQuotaService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.util.unit.DataSize;

import java.time.Duration;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

// Runs against a real Redis, so the counting (INCRBY) and the expiry are the real thing.
// The service is built here with small limits (1 MB anonymous, 2 MB logged in) instead of the
// 500 MB / 2 GB from application.properties, so no test has to move hundreds of megabytes.
@SpringBootTest
@Import(TestcontainersConfiguration.class)
public class UploadQuotaIntegrationTest {

    private static final long MB = DataSize.ofMegabytes(1).toBytes();

    @Autowired
    private StringRedisTemplate redisTemplate;

    private UploadQuotaService quota;

    @BeforeEach
    void setUp() {
        redisTemplate.delete(redisTemplate.keys("ratelimit:*"));
        quota = new UploadQuotaService(redisTemplate, DataSize.ofMegabytes(1), DataSize.ofMegabytes(2), Duration.ofDays(1));
    }

    @Test
    void allowsUploadsUpToTheLimitAndRefusesTheOneThatWouldGoOver() {
        quota.checkRoom(null, "203.0.113.5", MB / 2);
        quota.record(null, "203.0.113.5", MB / 2);
        quota.checkRoom(null, "203.0.113.5", MB / 2);       // exactly at the limit is still fine
        quota.record(null, "203.0.113.5", MB / 2);

        UploadQuotaExceededException ex = assertThrows(UploadQuotaExceededException.class,
                () -> quota.checkRoom(null, "203.0.113.5", 1));
        assertEquals("You've reached your daily upload limit (1 MB). Try again in about 24 hours, or log in for a higher limit.",
                ex.getMessage());
    }

    @Test
    void countsEachIpSeparately() {
        quota.record(null, "203.0.113.5", MB);

        assertThrows(UploadQuotaExceededException.class, () -> quota.checkRoom(null, "203.0.113.5", 1));
        assertDoesNotThrow(() -> quota.checkRoom(null, "198.51.100.7", MB));
    }

    @Test
    void countsALoggedInUserPerAccountWithTheHigherLimit() {
        quota.record(null, "203.0.113.5", MB);              // the school's IP is used up…

        // …but a logged-in user on the same IP has their own, larger allowance
        quota.checkRoom(7L, "203.0.113.5", MB);
        quota.record(7L, "203.0.113.5", MB);
        quota.checkRoom(7L, "203.0.113.5", MB);
        quota.record(7L, "203.0.113.5", MB);

        UploadQuotaExceededException ex = assertThrows(UploadQuotaExceededException.class,
                () -> quota.checkRoom(7L, "203.0.113.5", 1));
        assertEquals("You've reached your daily upload limit (2 MB). Try again in about 24 hours.", ex.getMessage());
    }

    @Test
    void theWindowStartsAtTheFirstUploadAndLaterUploadsDoNotPushItBack() {
        quota.record(null, "203.0.113.5", 100);
        String key = "ratelimit:upload-bytes:203.0.113.5";
        redisTemplate.expire(key, Duration.ofMinutes(30));  // as if the first upload was 23½ hours ago

        quota.record(null, "203.0.113.5", 100);

        assertEquals("200", redisTemplate.opsForValue().get(key));
        Long secondsLeft = redisTemplate.getExpire(key, TimeUnit.SECONDS);
        assertTrue(secondsLeft != null && secondsLeft <= 1800, "the second upload must not restart the 24 hours");
    }

    @Test
    void saysMinutesWhenLessThanAnHourIsLeft() {
        quota.record(null, "203.0.113.5", MB);
        redisTemplate.expire("ratelimit:upload-bytes:203.0.113.5", Duration.ofSeconds(90));  // 90 s rounds up to 2 minutes, with room for the test's own run time

        UploadQuotaExceededException ex = assertThrows(UploadQuotaExceededException.class,
                () -> quota.checkRoom(null, "203.0.113.5", 1));
        assertEquals("You've reached your daily upload limit (1 MB). Try again in 2 minutes, or log in for a higher limit.",
                ex.getMessage());
    }
}
