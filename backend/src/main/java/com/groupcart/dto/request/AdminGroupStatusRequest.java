package com.groupcart.dto.request;

import com.groupcart.entity.enums.GroupOrderStatus;
import jakarta.validation.constraints.NotNull;

public record AdminGroupStatusRequest(
    @NotNull(message = "Group status is required")
    GroupOrderStatus status
) {}
