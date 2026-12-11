package com.groupcart.dto.request;

import com.groupcart.entity.enums.DeliveryAllocationMethod;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record AdminGroupAllocationRequest(
    @NotNull(message = "Allocation method is required")
    DeliveryAllocationMethod allocationMethod,

    @DecimalMin("0.00")
    BigDecimal adminConfiguredShare
) {}
