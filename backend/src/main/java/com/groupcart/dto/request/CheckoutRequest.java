package com.groupcart.dto.request;

import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.PaymentMethod;
import jakarta.validation.constraints.NotNull;

public record CheckoutRequest(
    @NotNull(message = "Group order ID is required")
    Long groupOrderId,

    @NotNull(message = "Delivery method is required")
    DeliveryMethod deliveryMethod,

    Long pickupPointId,
    Long addressId,

    @NotNull(message = "Payment method is required")
    PaymentMethod paymentMethod,

    Boolean simulateFailure
) {}
