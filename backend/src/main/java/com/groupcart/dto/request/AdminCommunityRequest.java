package com.groupcart.dto.request;

import com.groupcart.entity.enums.CommunityType;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record AdminCommunityRequest(
    @NotBlank(message = "Community code is required")
    @Size(max = 32)
    String code,

    @NotBlank(message = "Community name is required")
    @Size(max = 120)
    String name,

    CommunityType communityType,

    @NotBlank(message = "City is required")
    @Size(max = 80)
    String city,

    @NotBlank(message = "Postal code is required")
    @Size(max = 20)
    String postalCode,

    @NotBlank(message = "Zone name is required")
    @Size(max = 80)
    String zoneName,

    @NotNull @DecimalMin("-90.0") @DecimalMax("90.0")
    BigDecimal centerLatitude,

    @NotNull @DecimalMin("-180.0") @DecimalMax("180.0")
    BigDecimal centerLongitude,

    Boolean active
) {}
