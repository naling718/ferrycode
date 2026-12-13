package com.naling.lightstream;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import software.amazon.awssdk.services.s3.S3Client;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
public class ShareFlowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private S3Client s3Client;

    @Value("${lightstream.storage.bucket}")
    private String bucket;

    @Test
    void fileCanBeClaimedOnlyOnce() throws Exception{
        // Arrange
        int objectBefore = s3Client.listObjectsV2(r -> r.bucket(bucket)).keyCount();
        MockMultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());

        // Share Act and Assert
        MvcResult shared = mockMvc.perform(multipart("/api/v1/file/share").file(file))
                .andExpect(status().isCreated())
                .andReturn();
        String code = JsonPath.read(shared.getResponse().getContentAsString(), "$.claimCode");
        assertEquals(objectBefore + 1, s3Client.listObjectsV2(r -> r.bucket(bucket)).keyCount());

        // Claim Act and Assert
        MvcResult claimed = mockMvc.perform(post("/api/v1/file/claim/" + code))
                .andExpect(request().asyncStarted())
                .andReturn();
        mockMvc.perform(asyncDispatch(claimed))
                .andExpect(status().isOk())
                .andExpect(content().string("hello"));

        // delete from redis after claiming
        mockMvc.perform(post("/api/v1/file/claim/" + code))
                .andExpect(status().isNotFound());
    }
}
