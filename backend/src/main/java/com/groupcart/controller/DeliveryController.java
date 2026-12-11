package com.groupcart.controller;

import com.groupcart.dto.response.DeliveryResponse;
import com.groupcart.entity.User;
import com.groupcart.service.CurrentUserService;
import com.groupcart.service.DeliveryService;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/deliveries")
public class DeliveryController {

    private final DeliveryService deliveryService;
    private final CurrentUserService currentUserService;

    public DeliveryController(DeliveryService deliveryService, CurrentUserService currentUserService) {
        this.deliveryService = deliveryService;
        this.currentUserService = currentUserService;
    }

    @GetMapping("/my")
    public List<DeliveryResponse> myDeliveries() {
        User user = currentUserService.requireCurrentUser();
        return deliveryService.getMyDeliveries(user);
    }

    @GetMapping("/orders/{orderId}")
    public DeliveryResponse getByOrder(@PathVariable Long orderId) {
        User user = currentUserService.requireCurrentUser();
        return deliveryService.getDeliveryByOrder(user, orderId);
    }
}
