package com.groupcart.dto.request;

import com.groupcart.entity.enums.CommunityType;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
    @NotBlank(message = "Full name is required")
    @Size(min = 2, max = 120)
    String fullName,

    @NotBlank(message = "Email is required")
    @Email(message = "Please enter a valid email address")
    @Size(max = 160)
    String email,

    @NotBlank(message = "Password is required")
    @Size(min = 8, max = 100, message = "Password must be at least 8 characters")
    String password,

    @NotBlank(message = "Mobile number is required")
    @Size(min = 7, max = 30)
    String phone,

    Long communityId,
    CommunityType communityType,
    String communityNameInput,
    String addressLabel,
    String streetLine1,
    String apartmentOrHouse,
    String flatNumber,
    String locality,
    String postalCode
) {}
