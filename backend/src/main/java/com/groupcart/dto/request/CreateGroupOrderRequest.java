package com.groupcart.dto.request;

import com.groupcart.entity.enums.DeliveryAllocationMethod;
import com.groupcart.entity.enums.DeliveryMethod;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateGroupOrderRequest(
    @Size(max = 160)
    String title,

    @NotNull(message = "Store ID is required")
    Long storeId,

    Long communityId,

    @NotNull(message = "Delivery method is required")
    DeliveryMethod deliveryMethod,

    DeliveryAllocationMethod allocationMethod,
    Long pickupPointId,
    Long addressId,

    @Min(value = 2, message = "Group capacity must allow at least 2 members")
    @Max(value = 20, message = "Group capacity cannot exceed 20 members")
    Integer maxMembers,

    @Min(value = 1, message = "Closing window must be at least 1 hour")
    @Max(value = 72, message = "Closing window cannot exceed 72 hours")
    Integer closingInHours
) {}
