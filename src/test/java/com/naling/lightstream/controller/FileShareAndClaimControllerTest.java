package com.naling.lightstream.controller;

import com.naling.lightstream.config.SecurityConfig;
import com.naling.lightstream.dto.ClaimInfoResponse;
import com.naling.lightstream.dto.ShareResponse;
import com.naling.lightstream.exception.ClaimNotFoundException;
import com.naling.lightstream.model.ClaimMode;
import com.naling.lightstream.model.FileMetadata;
import com.naling.lightstream.service.FileShareAndClaimService;
import com.naling.lightstream.service.FileStorageService;
import com.naling.lightstream.service.UploadQuotaService;
import com.naling.lightstream.exception.UploadQuotaExceededException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.http.AbortableInputStream;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;

import java.io.ByteArrayInputStream;
import java.time.Instant;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(FileShareAndClaimController.class)
@Import(SecurityConfig.class)
public class FileShareAndClaimControllerTest {

    @Autowired
    private MockMvc mockMvc;  // Spring already made it → just give it to the test

    @MockitoBean
    private FileShareAndClaimService fileShareAndClaimService; // make a fake service, and use it everywhere in Spring

    @MockitoBean
    private FileStorageService fileStorageService;

    @MockitoBean
    private StringRedisTemplate redisTemplate;

    @MockitoBean
    private UploadQuotaService uploadQuotaService;

    private ValueOperations<String, String> valueOps;

    @BeforeEach
    void setUp(){
        valueOps = mock(ValueOperations.class);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(valueOps.increment(anyString())).thenReturn(1L);
    }

    @Test
    void shareReturns201WithCode() throws Exception{
        // Arrange
        MockMultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain","hello".getBytes());
        when(fileShareAndClaimService.share(any(), any(), any())).thenReturn(new ShareResponse("AB3K", ClaimMode.ONCE, Instant.now()));
        // Act and Assert
        mockMvc.perform(
                        // Act
                        multipart("/api/v1/file/share").file(file).with(jwt().jwt(token -> token.subject("1")))) // a post with multipart/form-data
                // Assert
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.claimCode").value("AB3K"));
    }

    @Test
    void emptyFileReturns400() throws Exception{
        // Arrange
        MockMultipartFile file = new MockMultipartFile("file", "empty.txt", "text/plain", new byte[0]);
        mockMvc.perform(multipart("/api/v1/file/share").file(file).with(jwt().jwt(token -> token.subject("1"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("File must not be empty"));
    }

    @Test
    void jsonBodyReturns400() throws Exception{
        mockMvc.perform(post("/api/v1/file/share").with(jwt().jwt(token -> token.subject("1")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"test\":\"hello\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Request must be multipart/form-data with a 'file' part"));
        verify(fileShareAndClaimService, never()).share(any(), any(), any()); //never() proves the service was not called
    }

    @Test
    void wrongPartNameReturns400() throws Exception{
        MockMultipartFile file = new MockMultipartFile("document", "empty.txt", "text/plain", "hello".getBytes());
        mockMvc.perform(multipart("/api/v1/file/share").file(file).with(jwt().jwt(token -> token.subject("1"))))
                .andExpect(status().isBadRequest());
        verify(fileShareAndClaimService, never()).share(any(), any(), any());
    }

    @Test
    void tooLargeFileReturns413() throws Exception{
        // Arrange
        MockMultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "x".getBytes());
        when(fileShareAndClaimService.share(any(), any(), any())).thenThrow(new MaxUploadSizeExceededException(50 * 1024 * 1024));
        // Act and Assert
        mockMvc.perform(multipart("/api/v1/file/share").file(file).with(jwt().jwt(token -> token.subject("1"))))
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.message").value("File must be at most 50 MB"));
    }

    @Test
    void redisDownOnShareReturns503() throws Exception{
        MockMultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        when(fileShareAndClaimService.share(any(), any(), any())).thenThrow(new QueryTimeoutException("timeout"));

        mockMvc.perform(multipart("/api/v1/file/share").file(file).with(jwt().jwt(token -> token.subject("1"))))
                .andExpect(status().isServiceUnavailable());
    }

    @Test
    void claimStreamFileAndKeepsIt() throws Exception{
        // Arrange
        when(fileShareAndClaimService.claim(null, "AB3K"))
                .thenReturn(new FileMetadata("obj-1", "hello.txt","text/plain", 5));
        when(fileStorageService.download("obj-1"))
                .thenReturn(new ResponseInputStream<>(GetObjectResponse.builder().build(), // 	Empty S3 response details (normally the size, type, ETag…). Not needed here, so it's empty
                        AbortableInputStream.create(new ByteArrayInputStream("hello".getBytes()))));// Wraps it in the SDK's stream type
        // Act
        MvcResult result = mockMvc.perform(post("/api/v1/file/claim/AB3K"))
                .andExpect(request().asyncStarted()) // checks that the response really is asynchronous
                .andReturn(); // returns a StreamingResponseBody
        mockMvc.perform(asyncDispatch(result)) //  lets the streaming finish, then the checks look at the complete response
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", containsString("filename=\"hello.txt\"")))
                .andExpect(content().contentType("text/plain"))
                .andExpect(content().string("hello"));
        verify(fileStorageService, never()).delete("obj-1");
    }

    @Test
    void unknownCodeReturns404() throws Exception{
        when(fileShareAndClaimService.claim(null, "ZZZZ")).thenReturn(null);

        mockMvc.perform(post("/api/v1/file/claim/ZZZZ"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("No share found for code ZZZZ"));
        verify(fileStorageService, never()).download(anyString());
    }

    @Test
    void tooManyClaimsReturns429() throws Exception{
        when(valueOps.increment(anyString())).thenReturn(60L);
        mockMvc.perform(post("/api/v1/file/claim/AB3K")).andExpect(status().isNotFound()); // the 60th claim still goes through

        when(valueOps.increment(anyString())).thenReturn(61L);

        mockMvc.perform(post("/api/v1/file/claim/AB3K"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.message").value("Too many requests"));
        verify(fileShareAndClaimService, times(1)).claim(any(), anyString()); // only the 60th reached the service
    }

    @Test
    void shareOverTheDailyLimitReturns429AndStoresNothing() throws Exception{
        MockMultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        doThrow(new UploadQuotaExceededException("You've reached your daily upload limit (500 MB). Try again in about 3 hours, or log in for a higher limit."))
                .when(uploadQuotaService).checkRoom(isNull(), anyString(), eq(5L));

        mockMvc.perform(multipart("/api/v1/file/share").file(file))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.message").value("You've reached your daily upload limit (500 MB). Try again in about 3 hours, or log in for a higher limit."));
        verify(fileShareAndClaimService, never()).share(any(), any(), any());
        verify(uploadQuotaService, never()).record(any(), anyString(), anyLong());
    }

    @Test
    void shareCountsTheFileSizeAfterStoringIt() throws Exception{
        MockMultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        when(fileShareAndClaimService.share(any(), any(), any())).thenReturn(new ShareResponse("AB3K", ClaimMode.ONCE, Instant.now()));

        mockMvc.perform(multipart("/api/v1/file/share").file(file).with(jwt().jwt(j -> j.subject("7"))))
                .andExpect(status().isCreated());

        // logged in: counted per account (7), checked before the share and counted after it
        var order = inOrder(uploadQuotaService, fileShareAndClaimService);
        order.verify(uploadQuotaService).checkRoom(eq(7L), anyString(), eq(5L));
        order.verify(fileShareAndClaimService).share(eq(7L), any(), any());
        order.verify(uploadQuotaService).record(eq(7L), anyString(), eq(5L));
    }

    @Test
    void failedShareDoesNotUseUpTheQuota() throws Exception{
        MockMultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        when(fileShareAndClaimService.share(any(), any(), any())).thenThrow(new QueryTimeoutException("redis slow"));

        mockMvc.perform(multipart("/api/v1/file/share").file(file))
                .andExpect(status().isServiceUnavailable());
        verify(uploadQuotaService, never()).record(any(), anyString(), anyLong());
    }

    @Test
    void anonymousShareReturns201() throws Exception{
        MockMultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        when(fileShareAndClaimService.share(isNull(), any(), any())).thenReturn(new ShareResponse("AB3K", ClaimMode.ONCE, Instant.now()));

        mockMvc.perform(multipart("/api/v1/file/share").file(file))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.claimCode").value("AB3K"));
        verify(fileShareAndClaimService).share(isNull(), any(), any());
    }

    @Test
    void claimWithAuth() throws Exception{
        // Arrange
        when(fileShareAndClaimService.claim(1L, "AB3K"))
                .thenReturn(new FileMetadata("obj-1", "hello.txt","text/plain", 5));
        when(fileStorageService.download("obj-1"))
                .thenReturn(new ResponseInputStream<>(GetObjectResponse.builder().build(), // 	Empty S3 response details (normally the size, type, ETag…). Not needed here, so it's empty
                        AbortableInputStream.create(new ByteArrayInputStream("hello".getBytes()))));// Wraps it in the SDK's stream type
        // Act
        MvcResult result = mockMvc.perform(post("/api/v1/file/claim/AB3K").with(jwt().jwt(token -> token.subject("1"))))
                .andExpect(request().asyncStarted()) // checks that the response really is asynchronous
                .andReturn(); // returns a StreamingResponseBody
        mockMvc.perform(asyncDispatch(result)) //  lets the streaming finish, then the checks look at the complete response
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", containsString("filename=\"hello.txt\"")))
                .andExpect(content().contentType("text/plain"))
                .andExpect(content().string("hello"));
        verify(fileStorageService, never()).delete("obj-1");
        verify(fileShareAndClaimService).claim(1L, "AB3K");
    }

    // ---------- claim mode ----------

    @Test
    void shareWithUnlimitedModePassesItToService() throws Exception{
        MockMultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        when(fileShareAndClaimService.share(any(), any(), any()))
                .thenReturn(new ShareResponse("AB3K", ClaimMode.UNLIMITED, Instant.now()));

        // .param adds a form field next to the file, like the frontend's FormData will
        mockMvc.perform(multipart("/api/v1/file/share").file(file).param("mode", "UNLIMITED"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.mode").value("UNLIMITED"))
                .andExpect(jsonPath("$.expiresAt").exists());
        verify(fileShareAndClaimService).share(isNull(), any(), eq(ClaimMode.UNLIMITED));
    }

    @Test
    void shareWithoutModeDefaultsToOnce() throws Exception{
        MockMultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        when(fileShareAndClaimService.share(any(), any(), any()))
                .thenReturn(new ShareResponse("AB3K", ClaimMode.ONCE, Instant.now()));

        mockMvc.perform(multipart("/api/v1/file/share").file(file))
                .andExpect(status().isCreated());
        verify(fileShareAndClaimService).share(isNull(), any(), eq(ClaimMode.ONCE));
    }

    @Test
    void shareWithUnknownModeReturns400() throws Exception{
        MockMultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());

        // proves the MethodArgumentTypeMismatchException handler works (without it: 500)
        mockMvc.perform(multipart("/api/v1/file/share").file(file).param("mode", "FOREVER"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("ONCE")));
        verify(fileShareAndClaimService, never()).share(any(), any(), any());
    }

    // ---------- info ----------

    @Test
    void infoReturnsFileDetailsWithoutLogin() throws Exception{
        when(fileShareAndClaimService.info("AB3K")).thenReturn(new ClaimInfoResponse("hello.txt", 5, ClaimMode.ONCE));

        mockMvc.perform(get("/api/v1/file/claim/AB3K"))      // no token: info is public
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fileName").value("hello.txt"))
                .andExpect(jsonPath("$.size").value(5))
                .andExpect(jsonPath("$.mode").value("ONCE"))
                .andExpect(jsonPath("$.objKey").doesNotExist());  // the storage key must never leak
    }

    @Test
    void infoForUnknownCodeReturns404() throws Exception{
        when(fileShareAndClaimService.info("ZZZZ")).thenThrow(new ClaimNotFoundException("ZZZZ"));

        mockMvc.perform(get("/api/v1/file/claim/ZZZZ"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("No share found for code ZZZZ"));
    }
}
