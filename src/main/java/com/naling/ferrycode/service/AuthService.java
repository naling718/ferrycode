package com.naling.ferrycode.service;

import com.naling.ferrycode.exception.EmailAlreadyRegisteredException;
import com.naling.ferrycode.exception.InvalidCredentialsException;
import com.naling.ferrycode.user.User;
import com.naling.ferrycode.user.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Locale;

@Service
public class AuthService {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder){
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public User register(String email, String password){
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);//Locale.ROOT tells Java to use neutral lowercasing rules that don't depend on any language
        if (userRepository.existsByEmail(normalizedEmail)){
            throw new EmailAlreadyRegisteredException();
        }
        // Race condition
        String hash = passwordEncoder.encode(password);
        try {
            return userRepository.save(new User(normalizedEmail, hash));
        } catch (DataIntegrityViolationException e){
            throw new EmailAlreadyRegisteredException();
        }
    }

    public User authenticate(String email, String password){
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new InvalidCredentialsException());
        if (!passwordEncoder.matches(password, user.getPasswordHash())){
            throw new InvalidCredentialsException();
        }
        return user;
    }
}
