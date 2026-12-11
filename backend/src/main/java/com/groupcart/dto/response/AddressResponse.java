package com.groupcart.dto.response;

import com.groupcart.entity.enums.CommunityType;

public record AddressResponse(
    Long id,
    Long communityId,
    String communityName,
    CommunityType communityType,
    String zoneName,
    String label,
    String communityNameInput,
    String streetLine1,
    String streetLine2,
    String apartmentOrHouse,
    String flatNumber,
    String locality,
    String landmark,
    String postalCode,
    Boolean isDefault
) {}
