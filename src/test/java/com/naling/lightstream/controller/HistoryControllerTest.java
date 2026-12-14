package com.naling.lightstream.controller;

import com.naling.lightstream.config.SecurityConfig;
import com.naling.lightstream.dto.HistoryItemResponse;
import com.naling.lightstream.exception.HistoryItemNotFoundException;
import com.naling.lightstream.history.HistoryType;
import com.naling.lightstream.model.FileMetadata;
import com.naling.lightstream.service.FileStorageService;
import com.naling.lightstream.service.HistoryService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.http.AbortableInputStream;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;

import java.io.ByteArrayInputStream;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

import static org.hamcrest.CoreMatchers.containsString;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest({HistoryController.class, MeController.class})
@Import(SecurityConfig.class)
public class HistoryControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private HistoryService historyService;

    @MockitoBean
    private FileStorageService fileStorageService;

    @MockitoBean
    private StringRedisTemplate redisTemplate;

    @BeforeEach
    void setUp() {
        ValueOperations<String, String> valueOperations = mock(ValueOperations.class);
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.increment(anyString())).thenReturn(1L);
    }

    @Test
    void downloadStreamsOwnedFile() throws Exception {
        when(historyService.getOwnedFile(1L, 10L)).thenReturn(new FileMetadata("obj-1", "a.txt", "text/plain", 5));
        when(fileStorageService.download("obj-1"))
                .thenReturn(new ResponseInputStream<>(GetObjectResponse.builder().build(),
                        AbortableInputStream.create(new ByteArrayInputStream("hello".getBytes()))));

        MvcResult result = mockMvc.perform(get("/api/v1/me/history/10/file").with(jwt().jwt(token -> token.subject("1"))))
                .andExpect(request().asyncStarted())
                .andReturn();

        mockMvc.perform(asyncDispatch(result))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", containsString("filename=\"a.txt\"")))
                .andExpect(content().string("hello"));
    }

    @Test
    void downloadOfMissingItemReturns404() throws Exception {
        when(historyService.getOwnedFile(1L, 99L)).thenThrow(new HistoryItemNotFoundException(99L));

        mockMvc.perform(get("/api/v1/me/history/99/file").with(jwt().jwt(token -> token.subject("1"))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("No history item found with id 99"));
        verify(fileStorageService, never()).download(anyString());
    }

    @Test
    void listShowsTypeAndHidesInternalFields() throws Exception {
        Instant now = Instant.parse("2026-12-01T10:00:00Z");
        when(historyService.list(1L)).thenReturn(List.of(
                new HistoryItemResponse(11L, HistoryType.CLAIMED, "b.txt", 7L, now, now.plus(Duration.ofDays(7))),
                new HistoryItemResponse(10L, HistoryType.SHARED, "a.txt", 5L, now, now.plus(Duration.ofDays(7)))));

        mockMvc.perform(get("/api/v1/me/history").with(jwt().jwt(token -> token.subject("1"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].type").value("CLAIMED"))
                .andExpect(jsonPath("$[1].type").value("SHARED"))
                .andExpect(jsonPath("$[0].claimCode").doesNotExist())
                .andExpect(jsonPath("$[0].objectKey").doesNotExist());
    }

    @Test
    void downloadWithoutLoginReturns401() throws Exception {
        mockMvc.perform(get("/api/v1/me/history/10/file"))
                .andExpect(status().isUnauthorized());
        verify(historyService, never()).getOwnedFile(any(), any());
    }

    @Test
    void meReturnsUserFromToken() throws Exception {
        mockMvc.perform(get("/api/v1/me").with(jwt().jwt(token -> token.subject("1").claim("email", "alice@example.com"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.email").value("alice@example.com"));
    }

    @Test
    void meWithoutLoginReturns401() throws Exception {
        mockMvc.perform(get("/api/v1/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void corsPreflightFromFrontendIsAllowed() throws Exception {
        mockMvc.perform(options("/api/v1/me/history")
                        .header("Origin", "http://localhost:5173")
                        .header("Access-Control-Request-Method", "GET")
                        .header("Access-Control-Request-Headers", "Authorization"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
    }

    @Test
    void corsPreflightFromUnknownOriginIsRejected() throws Exception {
        mockMvc.perform(options("/api/v1/me/history")
                        .header("Origin", "https://evil.example")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
    }
}
