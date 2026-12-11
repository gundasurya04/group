package com.groupcart.dto.request;

import com.groupcart.entity.enums.DeliveryMethod;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
    @NotBlank(message = "Full name is required")
    @Size(min = 2, max = 120)
    String fullName,

    @NotBlank(message = "Mobile number is required")
    @Size(min = 7, max = 30)
    String phone,

    Long primaryCommunityId,
    DeliveryMethod deliveryPreference,
    Boolean notificationsEnabled
) {}
