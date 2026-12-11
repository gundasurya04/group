package com.groupcart.dto.response;

import com.groupcart.entity.enums.PaymentMethod;
import com.groupcart.entity.enums.PaymentStatus;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PaymentAdminResponse(
    Long paymentId,
    Long orderId,
    String orderNumber,
    String customerName,
    String groupCode,
    PaymentMethod method,
    BigDecimal amount,
    PaymentStatus status,
    String transactionRef,
    Boolean simulated,
    LocalDateTime paidAt,
    LocalDateTime createdAt
) {}
