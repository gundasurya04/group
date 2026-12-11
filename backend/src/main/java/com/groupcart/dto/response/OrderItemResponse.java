package com.groupcart.dto.response;

import java.math.BigDecimal;

public record OrderItemResponse(
    Long id,
    Long productId,
    String productName,
    String unitLabel,
    Integer quantity,
    BigDecimal unitPrice,
    BigDecimal lineTotal
) {}
