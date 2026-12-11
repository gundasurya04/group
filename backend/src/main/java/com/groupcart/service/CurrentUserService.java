package com.groupcart.service;

import com.groupcart.entity.User;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.UserRepository;
import java.util.Optional;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
public class CurrentUserService {

    private final UserRepository userRepository;

    public CurrentUserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public User requireCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            throw new ResourceNotFoundException("No authenticated user in context.");
        }
        return userRepository.findByEmailWithCommunity(auth.getName())
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found."));
    }

    public Optional<User> getOptionalCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            return Optional.empty();
        }
        return userRepository.findByEmailWithCommunity(auth.getName());
    }
}
