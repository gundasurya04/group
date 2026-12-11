package com.groupcart.dto.response;

import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.Role;

public record UserResponse(
    Long id,
    String fullName,
    String email,
    String phone,
    Role role,
    CommunityResponse primaryCommunity,
    DeliveryMethod deliveryPreference,
    Boolean notificationsEnabled,
    Boolean enabled
) {}
