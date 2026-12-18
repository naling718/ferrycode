package com.naling.ferrycode.controller;

import com.naling.ferrycode.dto.LoginRequest;
import com.naling.ferrycode.dto.LoginResponse;
import com.naling.ferrycode.dto.RegisterRequest;
import com.naling.ferrycode.dto.UserResponse;
import com.naling.ferrycode.service.AuthService;
import com.naling.ferrycode.service.TokenService;
import com.naling.ferrycode.user.User;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final AuthService authService;
    private final TokenService tokenService;

    public AuthController(AuthService authService, TokenService tokenService){
        this.authService = authService;
        this.tokenService = tokenService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse register(@RequestBody @Valid RegisterRequest request){
        User user = authService.register(request.email(), request.password());
        return new UserResponse(user.getId(), user.getEmail());
    }

    @PostMapping("/login")
    public LoginResponse login(@RequestBody @Valid LoginRequest request){
        User user = authService.authenticate(request.email(), request.password());
        return new LoginResponse(tokenService.issue(user), "Bearer", tokenService.getTtl().toSeconds());
    }
}
