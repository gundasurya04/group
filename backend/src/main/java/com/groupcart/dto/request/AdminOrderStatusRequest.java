package com.groupcart.dto.request;

import com.groupcart.entity.enums.DeliveryStatus;
import com.groupcart.entity.enums.OrderStatus;
import jakarta.validation.constraints.NotNull;

public record AdminOrderStatusRequest(
    @NotNull(message = "Order status is required")
    OrderStatus orderStatus,

    DeliveryStatus deliveryStatus,
    String courierName,
    String estimatedWindow
) {}
