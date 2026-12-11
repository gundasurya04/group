package com.groupcart.dto.response;

import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.OrderStatus;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record OrderResponse(
    Long id,
    String orderNumber,
    Long groupOrderId,
    String groupCode,
    String groupTitle,
    String groupStatus,
    Long userId,
    String customerName,
    Long storeId,
    String storeName,
    DeliveryMethod deliveryMethod,
    Long pickupPointId,
    String pickupPointName,
    Long addressId,
    String addressSummary,
    BigDecimal itemsSubtotal,
    BigDecimal deliveryFeeShare,
    BigDecimal doorstepCharge,
    BigDecimal taxAmount,
    BigDecimal totalAmount,
    OrderStatus status,
    List<OrderItemResponse> items,
    PaymentResponse payment,
    DeliveryResponse delivery,
    LocalDateTime placedAt,
    LocalDateTime updatedAt
) {}
