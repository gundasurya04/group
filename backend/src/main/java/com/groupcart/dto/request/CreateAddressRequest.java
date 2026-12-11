package com.groupcart.dto.request;

import com.groupcart.entity.enums.CommunityType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateAddressRequest(
    @NotNull(message = "Community is required")
    Long communityId,

    CommunityType communityType,

    @NotBlank(message = "Address label is required")
    @Size(max = 60)
    String label,

    @Size(max = 140)
    String communityNameInput,

    @NotBlank(message = "Street / address line is required")
    @Size(max = 200)
    String streetLine1,

    @Size(max = 200)
    String streetLine2,

    @NotBlank(message = "Apartment/block or house number is required")
    @Size(max = 80)
    String apartmentOrHouse,

    @Size(max = 60)
    String flatNumber,

    @Size(max = 140)
    String locality,

    @Size(max = 160)
    String landmark,

    @NotBlank(message = "Postal code is required")
    @Size(max = 20)
    String postalCode,

    Boolean isDefault
) {}
