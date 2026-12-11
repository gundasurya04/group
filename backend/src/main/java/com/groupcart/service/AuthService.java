package com.groupcart.service;

import com.groupcart.config.CustomUserDetailsService;
import com.groupcart.config.JwtService;
import com.groupcart.dto.request.LoginRequest;
import com.groupcart.dto.request.RegisterRequest;
import com.groupcart.dto.request.UpdateProfileRequest;
import com.groupcart.dto.response.AuthResponse;
import com.groupcart.dto.response.UserResponse;
import com.groupcart.entity.Address;
import com.groupcart.entity.Cart;
import com.groupcart.entity.Community;
import com.groupcart.entity.User;
import com.groupcart.entity.enums.CommunityType;
import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.NotificationType;
import com.groupcart.entity.enums.Role;
import com.groupcart.exception.BadRequestException;
import com.groupcart.exception.ConflictException;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.AddressRepository;
import com.groupcart.repository.CartRepository;
import com.groupcart.repository.CommunityRepository;
import com.groupcart.repository.UserRepository;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final CommunityRepository communityRepository;
    private final AddressRepository addressRepository;
    private final CartRepository cartRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final CustomUserDetailsService userDetailsService;
    private final JwtService jwtService;
    private final NotificationService notificationService;
    private final DtoMapper dtoMapper;

    public AuthService(
        UserRepository userRepository,
        CommunityRepository communityRepository,
        AddressRepository addressRepository,
        CartRepository cartRepository,
        PasswordEncoder passwordEncoder,
        AuthenticationManager authenticationManager,
        CustomUserDetailsService userDetailsService,
        JwtService jwtService,
        NotificationService notificationService,
        DtoMapper dtoMapper
    ) {
        this.userRepository = userRepository;
        this.communityRepository = communityRepository;
        this.addressRepository = addressRepository;
        this.cartRepository = cartRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.userDetailsService = userDetailsService;
        this.jwtService = jwtService;
        this.notificationService = notificationService;
        this.dtoMapper = dtoMapper;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByEmailIgnoreCase(request.email())) {
            throw new ConflictException("An account with this email already exists.");
        }

        Community community;
        if (request.communityId() != null) {
            community = communityRepository.findById(request.communityId())
                .orElseThrow(() -> new ResourceNotFoundException("Selected community not found."));
            if (!Boolean.TRUE.equals(community.getActive())) {
                throw new BadRequestException("Selected community is not active.");
            }
        } else {
            community = communityRepository.findByActiveTrueOrderByNameAsc().stream()
                .findFirst()
                .orElseThrow(() -> new BadRequestException("No active neighbourhood communities available."));
        }

        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(request.email().trim().toLowerCase());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setPhone(request.phone().trim());
        user.setRole(Role.CUSTOMER);
        user.setPrimaryCommunity(community);
        user.setDeliveryPreference(DeliveryMethod.COMMON_PICKUP);
        user.setNotificationsEnabled(true);
        user.setEnabled(true);
        user = userRepository.save(user);

        Cart cart = new Cart();
        cart.setUser(user);
        cartRepository.save(cart);

        boolean hasAddress = (request.streetLine1() != null && !request.streetLine1().isBlank())
            || (request.apartmentOrHouse() != null && !request.apartmentOrHouse().isBlank())
            || (request.flatNumber() != null && !request.flatNumber().isBlank())
            || (request.locality() != null && !request.locality().isBlank());

        if (hasAddress) {
            CommunityType commType = request.communityType() != null
                ? request.communityType()
                : community.getCommunityType();

            Address address = new Address();
            address.setUser(user);
            address.setCommunity(community);
            address.setCommunityType(commType);
            address.setLabel(request.addressLabel() != null && !request.addressLabel().isBlank()
                ? request.addressLabel().trim() : "Home");
            address.setCommunityNameInput(request.communityNameInput() != null && !request.communityNameInput().isBlank()
                ? request.communityNameInput().trim() : community.getName());
            address.setStreetLine1(request.streetLine1() != null && !request.streetLine1().isBlank()
                ? request.streetLine1().trim() : community.getName());
            address.setApartmentOrHouse(request.apartmentOrHouse() != null && !request.apartmentOrHouse().isBlank()
                ? request.apartmentOrHouse().trim() : (commType == CommunityType.GATED ? "Block A" : "House #1"));
            address.setFlatNumber(request.flatNumber() != null && !request.flatNumber().isBlank()
                ? request.flatNumber().trim() : null);
            address.setLocality(request.locality() != null && !request.locality().isBlank()
                ? request.locality().trim() : null);
            address.setPostalCode(request.postalCode() != null && !request.postalCode().isBlank()
                ? request.postalCode().trim() : community.getPostalCode());
            address.setIsDefault(true);
            addressRepository.save(address);
        }

        notificationService.notifyUser(
            user, null, null, NotificationType.SYSTEM,
            "Welcome to GroupCart!",
            "You joined " + community.getName() + ". Shop groceries and find nearby groups to split delivery expenses."
        );

        UserDetails userDetails = userDetailsService.loadUserByUsername(user.getEmail());
        String token = jwtService.generateToken(userDetails, user.getId(), user.getRole().name());
        return new AuthResponse(token, "Bearer", dtoMapper.toUserResponse(user));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        authenticationManager.authenticate(
            new UsernamePasswordAuthenticationToken(request.email().trim().toLowerCase(), request.password())
        );

        User user = userRepository.findByEmailWithCommunity(request.email().trim().toLowerCase())
            .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        UserDetails userDetails = userDetailsService.loadUserByUsername(user.getEmail());
        String token = jwtService.generateToken(userDetails, user.getId(), user.getRole().name());
        return new AuthResponse(token, "Bearer", dtoMapper.toUserResponse(user));
    }

    @Transactional(readOnly = true)
    public UserResponse getProfile(User user) {
        return dtoMapper.toUserResponse(user);
    }

    @Transactional
    public UserResponse updateProfile(User user, UpdateProfileRequest request) {
        user.setFullName(request.fullName().trim());
        user.setPhone(request.phone().trim());
        if (request.primaryCommunityId() != null) {
            Community community = communityRepository.findById(request.primaryCommunityId())
                .orElseThrow(() -> new ResourceNotFoundException("Community not found."));
            user.setPrimaryCommunity(community);
        }
        if (request.deliveryPreference() != null) {
            user.setDeliveryPreference(request.deliveryPreference());
        }
        if (request.notificationsEnabled() != null) {
            user.setNotificationsEnabled(request.notificationsEnabled());
        }
        return dtoMapper.toUserResponse(userRepository.save(user));
    }
}
