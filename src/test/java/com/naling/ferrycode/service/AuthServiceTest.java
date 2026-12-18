package com.naling.ferrycode.service;

import com.naling.ferrycode.exception.EmailAlreadyRegisteredException;
import com.naling.ferrycode.exception.InvalidCredentialsException;
import com.naling.ferrycode.user.User;
import com.naling.ferrycode.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class AuthServiceTest {
    private AuthService authService;

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setup(){
        authService = new AuthService(userRepository, passwordEncoder);
    }

    @Test
    void registerStoresHashNotPassword(){
        // Arrange
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("hashed123");
        when(userRepository.save(any(User.class))).thenAnswer(
                invocation -> invocation.getArgument(0));// invocation is the recorded call, The first argument (index 0) of that call passed to save
        // Act
        authService.register("alice@example.com", "password123"); // the container
        // Assert
        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(saved.capture()); //  It searches that log for a matching save call,capture() takes the User from that entry and stores it in saved
        assertEquals("alice@example.com", saved.getValue().getEmail());
        assertEquals("hashed123", saved.getValue().getPasswordHash());
    }

    @Test
    void registerNormalizesEmail(){
        // Arrange
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("hashed123");
        when(userRepository.save(any(User.class))).thenAnswer(
                invocation -> invocation.getArgument(0));// invocation is the recorded call, The first argument (index 0) of that call passed to save
        // Act
        User user = authService.register("  Alice@example.COM", "password123");
        // Assert
        assertEquals("alice@example.com", user.getEmail());
    }

    @Test
    void registerRejectsExistingEmail(){
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(true);

        assertThrows(EmailAlreadyRegisteredException.class,
                () -> authService.register("alice@example.com", "password123"));
        verify(userRepository, never()).save(any());
    }

    @Test
    void registerRejectsEmailTakenAtTheSameMoment(){
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("hashed123");
        when(userRepository.save(any(User.class))).thenThrow(
                new DataIntegrityViolationException("duplicate"));

        assertThrows(EmailAlreadyRegisteredException.class,
                () -> authService.register("alice@example.com", "password123"));
    }

    @Test
    void authenticateReturnsUserForCorrectPassword(){
        User user = new User("alice@example.com", "hashed123");
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("password123", "hashed123")).thenReturn(true);

        assertSame(user, authService.authenticate(" Alice@Example.com","password123"));
    }

    @Test
    void authenticateRejectWrongPassword(){
        User user = new User("alice@example.com", "hashed123");
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrongpassword", "hashed123")).thenReturn(false);

        assertThrows(InvalidCredentialsException.class, () -> authService.authenticate("alice@example.com", "wrongpassword"));
    }

    @Test
    void authenticateRejectsUnknownEmail(){
        when(userRepository.findByEmail("nobody@example.com")).thenReturn(Optional.empty());

        assertThrows(InvalidCredentialsException.class, () -> authService.authenticate("nobody@example.com", "password123"));
    }

}