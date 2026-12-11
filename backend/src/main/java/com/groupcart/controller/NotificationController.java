package com.groupcart.controller;

import com.groupcart.dto.response.NotificationResponse;
import com.groupcart.entity.User;
import com.groupcart.service.CurrentUserService;
import com.groupcart.service.NotificationService;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;
    private final CurrentUserService currentUserService;

    public NotificationController(NotificationService notificationService, CurrentUserService currentUserService) {
        this.notificationService = notificationService;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    public List<NotificationResponse> listMyNotifications() {
        User user = currentUserService.requireCurrentUser();
        return notificationService.getMyNotifications(user);
    }

    @GetMapping("/unread-count")
    public Map<String, Long> unreadCount() {
        User user = currentUserService.requireCurrentUser();
        return Map.of("unreadCount", notificationService.getUnreadCount(user));
    }

    @PatchMapping("/{id}/read")
    public NotificationResponse markRead(@PathVariable Long id) {
        User user = currentUserService.requireCurrentUser();
        return notificationService.markAsRead(user, id);
    }

    @PostMapping("/read-all")
    public Map<String, String> markAllRead() {
        User user = currentUserService.requireCurrentUser();
        notificationService.markAllRead(user);
        return Map.of("status", "ok");
    }
}
