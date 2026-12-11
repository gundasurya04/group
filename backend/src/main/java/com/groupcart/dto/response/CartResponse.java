package com.groupcart.dto.response;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record CartResponse(
    Long id,
    Long storeId,
    String storeName,
    BigDecimal storeMinimumOrderValue,
    BigDecimal storeBaseDeliveryFee,
    BigDecimal storeDoorstepSurcharge,
    Integer totalItemCount,
    BigDecimal subtotal,
    List<CartItemResponse> items,
    LocalDateTime updatedAt
) {}
