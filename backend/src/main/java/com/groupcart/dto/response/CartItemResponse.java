package com.groupcart.dto.response;

import java.math.BigDecimal;

public record CartItemResponse(
    Long id,
    Long productId,
    String sku,
    String productName,
    String category,
    String unitLabel,
    BigDecimal currentUnitPrice,
    Integer quantity,
    Integer stockQuantity,
    BigDecimal lineTotal,
    String badge
) {}
