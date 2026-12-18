package com.naling.ferrycode.service;

import com.naling.ferrycode.user.User;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.test.util.ReflectionTestUtils;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

public class TokenServiceTest {
    // test-only key: 32 zero bytes, fine because it never leaves the test
    private final SecretKey KEY = new SecretKeySpec(new byte[32], "HmacSHA256");

    private final JwtDecoder decoder = NimbusJwtDecoder.withSecretKey(KEY).build();
    private final TokenService tokenService = new TokenService(new NimbusJwtEncoder(new ImmutableSecret<>(KEY)),
            Duration.ofHours(1));

    @Test
    void issuedTokenCarriesUserClaims(){
        User user = new User("alice@example.com", "hashed123");
        ReflectionTestUtils.setField(user, "id", 42L);   // stand-in for the DB assigning an id

        Jwt jwt = decoder.decode(tokenService.issue(user));

        assertEquals("42", jwt.getSubject());
        assertEquals("alice@example.com", jwt.getClaimAsString("email"));
        assertEquals("lightstream", jwt.getClaimAsString("iss"));
        assertEquals(Duration.ofHours(1), Duration.between(jwt.getIssuedAt(), jwt.getExpiresAt()));
    }
}
