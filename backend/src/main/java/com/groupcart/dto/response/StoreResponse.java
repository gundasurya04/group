package com.groupcart.dto.response;

import com.groupcart.entity.enums.DeliveryAllocationMethod;
import java.math.BigDecimal;

public record StoreResponse(
    Long id,
    String code,
    String name,
    String description,
    Long communityId,
    String communityName,
    String zoneName,
    String addressText,
    BigDecimal minimumOrderValue,
    BigDecimal baseDeliveryFee,
    BigDecimal doorstepSurcharge,
    BigDecimal taxRatePercent,
    DeliveryAllocationMethod defaultAllocationMethod,
    BigDecimal adminConfiguredDeliveryShare,
    Integer maxGroupMembersDefault,
    String openingHours,
    Boolean active
) {}
