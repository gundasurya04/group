package com.groupcart.dto.request;

import com.groupcart.entity.enums.PaymentMethod;
import jakarta.validation.constraints.NotNull;

public record RetryPaymentRequest(
    @NotNull(message = "Payment method is required")
    PaymentMethod paymentMethod,

    Boolean simulateFailure
) {}
