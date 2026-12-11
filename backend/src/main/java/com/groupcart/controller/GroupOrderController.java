package com.groupcart.controller;

import com.groupcart.dto.request.AutoMatchGroupRequest;
import com.groupcart.dto.request.CreateGroupOrderRequest;
import com.groupcart.dto.request.JoinGroupOrderRequest;
import com.groupcart.dto.response.GroupMatchResultResponse;
import com.groupcart.dto.response.GroupOrderResponse;
import com.groupcart.entity.User;
import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.Role;
import com.groupcart.service.CurrentUserService;
import com.groupcart.service.GroupMatchingService;
import com.groupcart.service.GroupOrderService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/groups")
public class GroupOrderController {

    private final GroupOrderService groupOrderService;
    private final GroupMatchingService groupMatchingService;
    private final CurrentUserService currentUserService;

    public GroupOrderController(
        GroupOrderService groupOrderService,
        GroupMatchingService groupMatchingService,
        CurrentUserService currentUserService
    ) {
        this.groupOrderService = groupOrderService;
        this.groupMatchingService = groupMatchingService;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    public List<GroupOrderResponse> listGroups(
        @RequestParam(required = false) Long communityId,
        @RequestParam(required = false) Long storeId,
        @RequestParam(required = false) DeliveryMethod deliveryMethod,
        @RequestParam(defaultValue = "true") boolean activeOnly
    ) {
        Long currentUserId = currentUserService.getOptionalCurrentUser().map(User::getId).orElse(null);
        boolean isAdmin = currentUserService.getOptionalCurrentUser()
            .map(u -> u.getRole() == Role.ADMIN).orElse(false);
        return groupOrderService.listGroups(communityId, storeId, deliveryMethod, activeOnly, currentUserId, isAdmin);
    }

    @GetMapping("/my")
    public List<GroupOrderResponse> myGroups() {
        User user = currentUserService.requireCurrentUser();
        return groupOrderService.getMyGroups(user);
    }

    @GetMapping("/{id}")
    public GroupOrderResponse getGroup(@PathVariable Long id) {
        Long currentUserId = currentUserService.getOptionalCurrentUser().map(User::getId).orElse(null);
        boolean isAdmin = currentUserService.getOptionalCurrentUser()
            .map(u -> u.getRole() == Role.ADMIN).orElse(false);
        return groupOrderService.getGroupById(id, currentUserId, isAdmin);
    }

    @PostMapping
    public ResponseEntity<GroupOrderResponse> createGroup(@Valid @RequestBody CreateGroupOrderRequest request) {
        User user = currentUserService.requireCurrentUser();
        return ResponseEntity.status(HttpStatus.CREATED).body(groupOrderService.createGroupOrder(user, request));
    }

    @PostMapping("/{id}/join")
    public GroupOrderResponse joinGroup(
        @PathVariable Long id,
        @RequestBody(required = false) JoinGroupOrderRequest request
    ) {
        User user = currentUserService.requireCurrentUser();
        return groupOrderService.joinGroup(id, user, request);
    }

    @PostMapping("/{id}/leave")
    public GroupOrderResponse leaveGroup(@PathVariable Long id) {
        User user = currentUserService.requireCurrentUser();
        return groupOrderService.leaveGroup(id, user);
    }

    @PostMapping("/match/preview")
    public GroupMatchResultResponse previewMatch(@Valid @RequestBody AutoMatchGroupRequest request) {
        User user = currentUserService.requireCurrentUser();
        return groupMatchingService.previewMatch(user, request);
    }

    @PostMapping("/match")
    public GroupMatchResultResponse autoMatch(@Valid @RequestBody AutoMatchGroupRequest request) {
        User user = currentUserService.requireCurrentUser();
        return groupMatchingService.autoMatchAndJoin(user, request);
    }
}
