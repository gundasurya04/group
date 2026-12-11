package com.groupcart.dto.request;

import com.groupcart.entity.enums.PickupHubCategory;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AdminPickupPointRequest(
    @NotNull(message = "Community ID is required")
    Long communityId,

    PickupHubCategory hubCategory,

    @NotBlank(message = "Pickup point name is required")
    @Size(max = 140)
    String name,

    @NotBlank(message = "Landmark is required")
    @Size(max = 180)
    String landmark,

    @NotBlank(message = "Address text is required")
    @Size(max = 255)
    String addressText,

    @NotBlank(message = "Instructions are required")
    @Size(max = 300)
    String instructions,

    @NotNull @Min(1)
    Integer maxDailyCapacity,

    Boolean active
) {}
