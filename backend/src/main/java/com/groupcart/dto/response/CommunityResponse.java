package com.groupcart.dto.response;

import com.groupcart.entity.enums.CommunityType;
import java.math.BigDecimal;

public record CommunityResponse(
    Long id,
    String code,
    String name,
    CommunityType communityType,
    String city,
    String postalCode,
    String zoneName,
    BigDecimal centerLatitude,
    BigDecimal centerLongitude,
    Boolean active
) {}
