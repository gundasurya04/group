package com.groupcart.dto.response;

import java.math.BigDecimal;

public record AdminOverviewResponse(
    long totalUsers,
    long totalCommunities,
    long totalStores,
    long totalProducts,
    long activeGroups,
    long totalOrders,
    long pendingOrders,
    long completedOrders,
    BigDecimal totalGroupOrderValue,
    BigDecimal totalGrossMerchandiseValue,
    BigDecimal estimatedNeighbourDeliverySavings,
    double averageGroupSize,
    double groupParticipationRatePercent
) {}
