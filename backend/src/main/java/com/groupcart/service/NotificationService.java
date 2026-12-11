package com.groupcart.service;

import com.groupcart.dto.response.NotificationResponse;
import com.groupcart.entity.GroupMember;
import com.groupcart.entity.GroupOrder;
import com.groupcart.entity.Notification;
import com.groupcart.entity.Order;
import com.groupcart.entity.User;
import com.groupcart.entity.enums.NotificationType;
import com.groupcart.exception.ForbiddenException;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.NotificationRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final DtoMapper dtoMapper;

    public NotificationService(NotificationRepository notificationRepository, DtoMapper dtoMapper) {
        this.notificationRepository = notificationRepository;
        this.dtoMapper = dtoMapper;
    }

    @Transactional
    public void notifyUser(User user, GroupOrder group, Order order, NotificationType type, String title, String message) {
        Notification notification = new Notification();
        notification.setUser(user);
        notification.setGroupOrder(group);
        notification.setOrder(order);
        notification.setType(type);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setIsRead(false);
        notificationRepository.save(notification);
    }

    @Transactional
    public void notifyMembers(List<GroupMember> members, GroupOrder group, NotificationType type,
                              String title, String message, Long excludeUserId) {
        for (GroupMember member : members) {
            if (excludeUserId != null && member.getUser().getId().equals(excludeUserId)) {
                continue;
            }
            notifyUser(member.getUser(), group, null, type, title, message);
        }
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> getMyNotifications(User user) {
        return notificationRepository.findTop40ByUserIdOrderByCreatedAtDesc(user.getId()).stream()
            .map(dtoMapper::toNotificationResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(User user) {
        return notificationRepository.countByUserIdAndIsReadFalse(user.getId());
    }

    @Transactional
    public NotificationResponse markAsRead(User user, Long notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
            .orElseThrow(() -> new ResourceNotFoundException("Notification not found."));
        if (!notification.getUser().getId().equals(user.getId())) {
            throw new ForbiddenException("Cannot modify another user's notification.");
        }
        notification.setIsRead(true);
        return dtoMapper.toNotificationResponse(notificationRepository.save(notification));
    }

    @Transactional
    public void markAllRead(User user) {
        List<Notification> notifications = notificationRepository.findTop40ByUserIdOrderByCreatedAtDesc(user.getId());
        for (Notification n : notifications) {
            if (!Boolean.TRUE.equals(n.getIsRead())) {
                n.setIsRead(true);
            }
        }
        notificationRepository.saveAll(notifications);
    }
}
