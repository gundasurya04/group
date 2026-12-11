package com.groupcart.dto.response;

import com.groupcart.entity.enums.CommunityType;
import com.groupcart.entity.enums.PickupHubCategory;

public record PickupPointResponse(
    Long id,
    Long communityId,
    String communityName,
    CommunityType communityType,
    String zoneName,
    PickupHubCategory hubCategory,
    String name,
    String landmark,
    String addressText,
    String instructions,
    Integer maxDailyCapacity,
    Boolean active
) {}
