package com.groupcart.controller;

import com.groupcart.dto.request.LoginRequest;
import com.groupcart.dto.request.RegisterRequest;
import com.groupcart.dto.request.UpdateProfileRequest;
import com.groupcart.dto.response.AuthResponse;
import com.groupcart.dto.response.UserResponse;
import com.groupcart.entity.User;
import com.groupcart.service.AuthService;
import com.groupcart.service.CurrentUserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class AuthController {

    private final AuthService authService;
    private final CurrentUserService currentUserService;

    public AuthController(AuthService authService, CurrentUserService currentUserService) {
        this.authService = authService;
        this.currentUserService = currentUserService;
    }

    @PostMapping("/auth/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/auth/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @GetMapping("/users/me")
    public UserResponse getProfile() {
        User user = currentUserService.requireCurrentUser();
        return authService.getProfile(user);
    }

    @PutMapping("/users/me")
    public UserResponse updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
        User user = currentUserService.requireCurrentUser();
        return authService.updateProfile(user, request);
    }
}
