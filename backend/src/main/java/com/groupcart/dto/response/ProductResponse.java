package com.groupcart.dto.response;

import java.math.BigDecimal;

public record ProductResponse(
    Long id,
    Long storeId,
    String storeName,
    String sku,
    String name,
    String category,
    String description,
    String unitLabel,
    BigDecimal price,
    BigDecimal mrp,
    Integer stockQuantity,
    String imageUrl,
    String badge,
    Boolean active
) {}
