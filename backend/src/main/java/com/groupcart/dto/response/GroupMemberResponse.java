package com.groupcart.dto.response;

import com.groupcart.entity.enums.GroupMemberStatus;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record GroupMemberResponse(
    Long id,
    Long userId,
    String displayName,
    String communityLabel,
    BigDecimal cartSubtotalSnapshot,
    BigDecimal deliveryFeeShare,
    GroupMemberStatus status,
    boolean currentUser,
    LocalDateTime joinedAt
) {}
