package com.naling.ferrycode;

import com.jayway.jsonpath.JsonPath;
import com.naling.ferrycode.user.User;
import com.naling.ferrycode.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
public class AuthFlowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setup(){
        userRepository.deleteAll();
    }

    @Test
    void registerStoresBcryptHashAndRejectsDuplicate() throws Exception{
        String body = "{\"email\":\"alice@example.com\",\"password\":\"password123\"}";
        // The first time register
        mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
        // Assert the first register
        // orElseThrow(), if a user is there, unwrap it and give back the plain User.
        User user = userRepository.findByEmail("alice@example.com").orElseThrow();
        assertNotEquals("password", user.getPasswordHash());
        assertTrue(user.getPasswordHash().startsWith("$2a$"));
        assertTrue(passwordEncoder.matches("password123", user.getPasswordHash()));

        // The second time reject
        mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict());
    }

    @Test
    void loggedInUserCanShareAndAnyoneCanClaim() throws Exception{
        // register
        String credentials = "{\"email\":\"bob@example.com\",\"password\":\"password123\"}";
        mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(credentials))
                .andExpect(status().isCreated());
        // login in and get the token
        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(credentials))
                .andExpect(status().isOk())
                .andReturn();
        String token = JsonPath.read(loginResult.getResponse().getContentAsString(), "$.accessToken");
        // share file
        MockMultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        MvcResult shared = mockMvc.perform(multipart("/api/v1/file/share").file(file)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isCreated())
                .andReturn();
        String code = JsonPath.read(shared.getResponse().getContentAsString(), "$.claimCode");
        // claim file
        MvcResult claimed = mockMvc.perform(post("/api/v1/file/claim/" + code))
                .andExpect(request().asyncStarted())
                .andReturn();
        mockMvc.perform(asyncDispatch(claimed))
                .andExpect(status().isOk())
                .andExpect(content().string("hello"));
    }

    @Test
    void invalidTokenReturns401() throws Exception{
        MockMultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        mockMvc.perform(multipart("/api/v1/file/share").file(file)
                        .header("Authorization", "Bearer not_real_token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Login required"));
    }


}
