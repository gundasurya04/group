package com.groupcart.dto.request;

import com.groupcart.entity.enums.DeliveryAllocationMethod;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record AdminStoreRequest(
    @NotBlank(message = "Store code is required")
    @Size(max = 32)
    String code,

    @NotBlank(message = "Store name is required")
    @Size(max = 140)
    String name,

    @NotBlank(message = "Description is required")
    @Size(max = 500)
    String description,

    @NotNull(message = "Community ID is required")
    Long communityId,

    @NotBlank(message = "Address is required")
    @Size(max = 255)
    String addressText,

    @NotNull @DecimalMin("1.00")
    BigDecimal minimumOrderValue,

    @NotNull @DecimalMin("0.00")
    BigDecimal baseDeliveryFee,

    @NotNull @DecimalMin("0.00")
    BigDecimal doorstepSurcharge,

    @DecimalMin("0.00") @DecimalMax("28.00")
    BigDecimal taxRatePercent,

    DeliveryAllocationMethod defaultAllocationMethod,

    @DecimalMin("0.00")
    BigDecimal adminConfiguredDeliveryShare,

    @NotNull @Min(2) @Max(20)
    Integer maxGroupMembersDefault,

    @NotBlank @Size(max = 80)
    String openingHours,

    Boolean active
) {}
