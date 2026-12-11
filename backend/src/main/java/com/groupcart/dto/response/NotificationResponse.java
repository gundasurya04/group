package com.groupcart.dto.response;

import com.groupcart.entity.enums.NotificationType;
import java.time.LocalDateTime;

public record NotificationResponse(
    Long id,
    Long groupOrderId,
    Long orderId,
    NotificationType type,
    String title,
    String message,
    Boolean isRead,
    LocalDateTime createdAt
) {}
