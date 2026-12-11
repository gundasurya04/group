package com.groupcart.dto.response;

import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.DeliveryStatus;
import java.time.LocalDateTime;

public record DeliveryResponse(
    Long id,
    Long orderId,
    Long groupOrderId,
    String groupCode,
    DeliveryMethod deliveryMethod,
    Long pickupPointId,
    String pickupPointName,
    String pickupPointAddress,
    Long addressId,
    String addressSummary,
    String trackingCode,
    String courierName,
    DeliveryStatus status,
    String estimatedWindow,
    Boolean simulated,
    String simulationNote,
    LocalDateTime updatedAt
) {}
