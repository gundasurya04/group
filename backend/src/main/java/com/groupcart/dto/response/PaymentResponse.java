package com.groupcart.dto.response;

import com.groupcart.entity.enums.PaymentMethod;
import com.groupcart.entity.enums.PaymentStatus;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PaymentResponse(
    Long id,
    String transactionRef,
    PaymentMethod method,
    BigDecimal amount,
    PaymentStatus status,
    Boolean simulated,
    String simulationNote,
    LocalDateTime paidAt,
    LocalDateTime createdAt
) {}
