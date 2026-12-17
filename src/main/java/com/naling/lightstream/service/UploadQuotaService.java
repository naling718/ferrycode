package com.naling.lightstream.service;

import com.naling.lightstream.exception.UploadQuotaExceededException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.util.unit.DataSize;

import java.time.Duration;
import java.util.concurrent.TimeUnit;

/**
 * Caps how many bytes one client may share per window (a day by default), so nobody can fill the storage.
 * The request rate limit counts uploads; this counts their size.
 *
 * A logged-in user is counted per account. Anyone else is counted per IP address, and a whole school
 * often shares one address, which is why the logged-in limit is higher.
 *
 * The window starts at the client's first upload and lasts 24 hours, the same as RateLimitInterceptor.
 * The key starts with "ratelimit:" so tests that reset the rate limits reset this too.
 */
@Service
public class UploadQuotaService {
    static final String KEY_PREFIX = "ratelimit:upload-bytes:";

    private final StringRedisTemplate redisTemplate;
    private final DataSize anonymousLimit;
    private final DataSize userLimit;
    private final Duration window;

    public UploadQuotaService(StringRedisTemplate redisTemplate,
                              @Value("${lightstream.upload-quota.anonymous-per-day}") DataSize anonymousLimit,
                              @Value("${lightstream.upload-quota.user-per-day}") DataSize userLimit,
                              @Value("${lightstream.upload-quota.window}") Duration window) {
        this.redisTemplate = redisTemplate;
        this.anonymousLimit = anonymousLimit;
        this.userLimit = userLimit;
        this.window = window;
    }

    /** Throws if storing {@code bytes} more would take this client over its limit. Changes nothing. */
    public void checkRoom(Long userId, String ip, long bytes) {
        String key = key(userId, ip);
        String stored = redisTemplate.opsForValue().get(key);
        long used = stored == null ? 0 : Long.parseLong(stored);
        DataSize limit = userId != null ? userLimit : anonymousLimit;
        if (used + bytes > limit.toBytes()) {
            Long secondsLeft = redisTemplate.getExpire(key, TimeUnit.SECONDS);
            throw new UploadQuotaExceededException(message(limit, secondsLeft, userId != null));
        }
    }

    /** Adds a stored file's size. Call it only after the share succeeded, so a failed upload costs nothing. */
    public void record(Long userId, String ip, long bytes) {
        String key = key(userId, ip);
        Long total = redisTemplate.opsForValue().increment(key, bytes);
        // the first upload in the window creates the key: start the clock
        if (total != null && total == bytes) {
            redisTemplate.expire(key, window);
        }
    }

    private static String key(Long userId, String ip) {
        // "user:<id>" matches how RateLimitInterceptor names a logged-in client
        return KEY_PREFIX + (userId != null ? "user:" + userId : ip);
    }

    static String message(DataSize limit, Long secondsLeft, boolean loggedIn) {
        String text = "You've reached your daily upload limit (" + readable(limit) + "). Try again " + whenAgain(secondsLeft);
        return loggedIn ? text + "." : text + ", or log in for a higher limit.";
    }

    private static String readable(DataSize size) {
        long bytes = size.toBytes();
        if (bytes >= DataSize.ofGigabytes(1).toBytes() && bytes % DataSize.ofGigabytes(1).toBytes() == 0) {
            return size.toGigabytes() + " GB";
        }
        return size.toMegabytes() + " MB";
    }

    // getExpire gives -1 for a key without expiry and -2 for a missing one: say "later" rather than a wrong time
    private static String whenAgain(Long secondsLeft) {
        if (secondsLeft == null || secondsLeft <= 0) {
            return "later";
        }
        if (secondsLeft >= 3600) {
            long hours = (secondsLeft + 3599) / 3600;  // round up, so "about 1 hour" never means 59 minutes too early
            return "in about " + hours + (hours == 1 ? " hour" : " hours");
        }
        long minutes = (secondsLeft + 59) / 60;
        return "in " + minutes + (minutes == 1 ? " minute" : " minutes");
    }
}
