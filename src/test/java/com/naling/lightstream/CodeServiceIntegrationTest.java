package com.naling.lightstream;

import com.naling.lightstream.service.CodeService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.core.StringRedisTemplate;

import static org.junit.jupiter.api.Assertions.*;

// Runs the Lua script against a real Redis. Mock tests only check that Java passes the right
// key and value; only this test would catch a mistake inside the script (e.g. KEY[1] instead of KEYS[1]).
@SpringBootTest
@Import(TestcontainersConfiguration.class)
public class CodeServiceIntegrationTest {

    @Autowired
    private CodeService codeService;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @AfterEach
    void cleanUp() {
        redisTemplate.delete("file:TEST");
        redisTemplate.delete("file:PEEK");
    }

    @Test
    void releaseIfMatchDeletesOnlyTheExpectedValue() {
        // The code was reused: it now holds Carol's share
        redisTemplate.opsForValue().set("file:TEST", "carols-file");

        // Bob still holds the old value (Alice's file): Carol's code must survive
        assertFalse(codeService.releaseIfMatch("TEST", "alices-file"));
        assertEquals("carols-file", redisTemplate.opsForValue().get("file:TEST"));

        // the matching value is deleted
        assertTrue(codeService.releaseIfMatch("TEST", "carols-file"));
        assertNull(redisTemplate.opsForValue().get("file:TEST"));
    }

    @Test
    void releaseIfMatchOnMissingKeyReturnsFalse() {
        // GET on a missing key returns false in Lua, which never equals a string
        assertFalse(codeService.releaseIfMatch("NONE", "anything"));
    }

    @Test
    void peekDoesNotDelete() {
        redisTemplate.opsForValue().set("file:PEEK", "value");

        assertEquals("value", codeService.peek("PEEK"));
        assertEquals("value", redisTemplate.opsForValue().get("file:PEEK"));
    }
}
