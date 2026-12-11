package com.groupcart.dto.request;

import com.groupcart.entity.enums.DeliveryMethod;
import jakarta.validation.constraints.NotNull;

public record AutoMatchGroupRequest(
    @NotNull(message = "Store ID is required")
    Long storeId,

    Long communityId,

    @NotNull(message = "Delivery method is required")
    DeliveryMethod deliveryMethod,

    Long pickupPointId,
    Long addressId,
    Boolean createIfNoMatch
) {}
