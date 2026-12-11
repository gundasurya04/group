package com.groupcart.service;

import com.groupcart.dto.request.AdminGroupAllocationRequest;
import com.groupcart.dto.request.AdminGroupStatusRequest;
import com.groupcart.dto.request.AdminOrderStatusRequest;
import com.groupcart.dto.response.AdminOverviewResponse;
import com.groupcart.dto.response.GroupOrderResponse;
import com.groupcart.dto.response.OrderResponse;
import com.groupcart.dto.response.PaymentAdminResponse;
import com.groupcart.dto.response.UserResponse;
import com.groupcart.entity.*;
import com.groupcart.entity.enums.*;
import com.groupcart.exception.BadRequestException;
import com.groupcart.exception.ConflictException;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminService {

    private final UserRepository userRepository;
    private final CommunityRepository communityRepository;
    private final StoreRepository storeRepository;
    private final ProductRepository productRepository;
    private final GroupOrderRepository groupOrderRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final DeliveryRepository deliveryRepository;
    private final GroupPricingService groupPricingService;
    private final NotificationService notificationService;
    private final DtoMapper dtoMapper;

    public AdminService(
        UserRepository userRepository,
        CommunityRepository communityRepository,
        StoreRepository storeRepository,
        ProductRepository productRepository,
        GroupOrderRepository groupOrderRepository,
        GroupMemberRepository groupMemberRepository,
        OrderRepository orderRepository,
        PaymentRepository paymentRepository,
        DeliveryRepository deliveryRepository,
        GroupPricingService groupPricingService,
        NotificationService notificationService,
        DtoMapper dtoMapper
    ) {
        this.userRepository = userRepository;
        this.communityRepository = communityRepository;
        this.storeRepository = storeRepository;
        this.productRepository = productRepository;
        this.groupOrderRepository = groupOrderRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.orderRepository = orderRepository;
        this.paymentRepository = paymentRepository;
        this.deliveryRepository = deliveryRepository;
        this.groupPricingService = groupPricingService;
        this.notificationService = notificationService;
        this.dtoMapper = dtoMapper;
    }

    @Transactional(readOnly = true)
    public AdminOverviewResponse getOverview() {
        List<GroupOrder> groups = groupOrderRepository.findAllWithDetails();
        List<Order> orders = orderRepository.findAllWithDetails();

        long activeGroups = groups.stream()
            .filter(g -> g.getStatus() == GroupOrderStatus.OPEN
                || g.getStatus() == GroupOrderStatus.FULL
                || g.getStatus() == GroupOrderStatus.PENDING_CONFIRMATION
                || g.getStatus() == GroupOrderStatus.CONFIRMED
                || g.getStatus() == GroupOrderStatus.SUBMITTED)
            .count();

        long pendingOrders = orders.stream()
            .filter(o -> o.getStatus() != OrderStatus.COMPLETED && o.getStatus() != OrderStatus.CANCELLED)
            .count();

        long completedOrders = orders.stream()
            .filter(o -> o.getStatus() == OrderStatus.COMPLETED)
            .count();

        BigDecimal totalGroupOrderValue = groups.stream()
            .filter(g -> g.getStatus() != GroupOrderStatus.CANCELLED)
            .map(GroupOrder::getCurrentSubtotal)
            .reduce(BigDecimal.ZERO, BigDecimal::add)
            .setScale(2, RoundingMode.HALF_UP);

        BigDecimal gmv = orders.stream()
            .filter(o -> o.getStatus() != OrderStatus.CANCELLED)
            .map(Order::getTotalAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add)
            .setScale(2, RoundingMode.HALF_UP);

        BigDecimal deliverySavings = orders.stream()
            .filter(o -> o.getStatus() != OrderStatus.CANCELLED)
            .map(o -> o.getGroupOrder().getBaseDeliveryFee()
                .subtract(o.getDeliveryFeeShare().add(o.getDoorstepCharge()))
                .max(BigDecimal.ZERO))
            .reduce(BigDecimal.ZERO, BigDecimal::add)
            .setScale(2, RoundingMode.HALF_UP);

        double avgGroupSize = groups.isEmpty()
            ? 0.0
            : Math.round(groups.stream().mapToInt(GroupOrder::getMemberCount).average().orElse(0.0) * 100.0) / 100.0;

        long totalUsers = userRepository.count();
        long participatingUsers = groups.stream()
            .flatMap(g -> groupMemberRepository.findActiveByGroupOrderId(g.getId()).stream())
            .map(gm -> gm.getUser().getId())
            .distinct()
            .count();
        double participationPct = totalUsers == 0
            ? 0.0
            : Math.round(((double) participatingUsers / (double) totalUsers) * 1000.0) / 10.0;

        return new AdminOverviewResponse(
            totalUsers,
            communityRepository.count(),
            storeRepository.count(),
            productRepository.count(),
            activeGroups,
            orders.size(),
            pendingOrders,
            completedOrders,
            totalGroupOrderValue,
            gmv,
            deliverySavings,
            avgGroupSize,
            participationPct
        );
    }

    @Transactional(readOnly = true)
    public List<UserResponse> getAllUsers() {
        return userRepository.findAll().stream()
            .map(dtoMapper::toUserResponse)
            .toList();
    }

    @Transactional
    public UserResponse updateUserEnabled(Long userId, boolean enabled) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("User not found."));
        user.setEnabled(enabled);
        return dtoMapper.toUserResponse(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public List<GroupOrderResponse> getAllGroupOrders(Long adminUserId) {
        return groupOrderRepository.findAllWithDetails().stream()
            .map(g -> dtoMapper.toGroupOrderResponse(
                g, groupMemberRepository.findActiveByGroupOrderId(g.getId()), adminUserId, true))
            .toList();
    }

    @Transactional
    public GroupOrderResponse updateGroupAllocation(Long groupId, AdminGroupAllocationRequest req, Long adminUserId) {
        GroupOrder group = groupOrderRepository.findByIdForUpdate(groupId)
            .orElseThrow(() -> new ResourceNotFoundException("Group order not found."));
        group.setAllocationMethod(req.allocationMethod());
        group.setAdminConfiguredShare(req.adminConfiguredShare());
        List<GroupMember> members = groupMemberRepository.findActiveByGroupOrderId(groupId);
        groupPricingService.recalculateGroupFinancials(group, members);
        return dtoMapper.toGroupOrderResponse(group, members, adminUserId, true);
    }

    @Transactional
    public GroupOrderResponse updateGroupOrderStatus(Long groupId, AdminGroupStatusRequest req, Long adminUserId) {
        GroupOrder group = groupOrderRepository.findByIdForUpdate(groupId)
            .orElseThrow(() -> new ResourceNotFoundException("Group order not found."));

        GroupOrderStatus targetStatus = req.status();
        if ((targetStatus == GroupOrderStatus.CONFIRMED || targetStatus == GroupOrderStatus.SUBMITTED)
            && group.getCurrentSubtotal().compareTo(group.getMinOrderValue()) < 0) {
            throw new BadRequestException("Cannot confirm or submit group before minimum target (₹"
                + group.getMinOrderValue() + ") is reached.");
        }

        group.setStatus(targetStatus);
        group = groupOrderRepository.save(group);

        List<Order> linkedOrders = orderRepository.findByGroupOrderId(groupId);
        List<Delivery> linkedDeliveries = deliveryRepository.findByGroupOrderId(groupId);

        for (Order o : linkedOrders) {
            if (o.getStatus() == OrderStatus.CANCELLED || o.getStatus() == OrderStatus.PENDING_PAYMENT) {
                continue;
            }
            switch (targetStatus) {
                case CONFIRMED -> o.setStatus(OrderStatus.CONFIRMED);
                case SUBMITTED -> o.setStatus(OrderStatus.SUBMITTED_TO_STORE);
                case COMPLETED -> o.setStatus(OrderStatus.COMPLETED);
                case CANCELLED -> o.setStatus(OrderStatus.CANCELLED);
                default -> {}
            }
        }
        orderRepository.saveAll(linkedOrders);

        for (Delivery d : linkedDeliveries) {
            switch (targetStatus) {
                case SUBMITTED -> d.setStatus(DeliveryStatus.PACKING);
                case COMPLETED -> d.setStatus(DeliveryStatus.COMPLETED);
                case CANCELLED -> d.setStatus(DeliveryStatus.CANCELLED);
                default -> {}
            }
        }
        deliveryRepository.saveAll(linkedDeliveries);

        List<GroupMember> members = groupMemberRepository.findActiveByGroupOrderId(groupId);
        notificationService.notifyMembers(
            members, group, NotificationType.DELIVERY_UPDATE,
            "Group " + group.getGroupCode() + " updated: " + targetStatus.name(),
            "Administrator updated consolidated group status to " + targetStatus.name().replace('_', ' ') + ".",
            null
        );

        return dtoMapper.toGroupOrderResponse(group, members, adminUserId, true);
    }

    @Transactional
    public OrderResponse updateOrderAndDeliveryStatus(Long orderId, AdminOrderStatusRequest req) {
        Order order = orderRepository.findByIdWithDetails(orderId)
            .orElseThrow(() -> new ResourceNotFoundException("Order not found."));
        Payment payment = paymentRepository.findByOrderId(orderId).orElse(null);

        if (req.orderStatus() != OrderStatus.PENDING_PAYMENT && req.orderStatus() != OrderStatus.CANCELLED
            && payment != null && payment.getStatus() != PaymentStatus.PAID) {
            throw new BadRequestException("Cannot advance an unpaid order beyond PENDING_PAYMENT.");
        }

        order.setStatus(req.orderStatus());
        orderRepository.save(order);

        Delivery delivery = deliveryRepository.findByOrderIdWithDetails(orderId).orElse(null);
        if (delivery != null) {
            if (req.deliveryStatus() != null) {
                delivery.setStatus(req.deliveryStatus());
            } else {
                delivery.setStatus(mapOrderStatusToDeliveryStatus(req.orderStatus()));
            }
            if (req.courierName() != null && !req.courierName().isBlank()) {
                delivery.setCourierName(req.courierName().trim());
            }
            if (req.estimatedWindow() != null && !req.estimatedWindow().isBlank()) {
                delivery.setEstimatedWindow(req.estimatedWindow().trim());
            }
            deliveryRepository.save(delivery);
        }

        notificationService.notifyUser(
            order.getUser(), order.getGroupOrder(), order, NotificationType.DELIVERY_UPDATE,
            "Order " + order.getOrderNumber() + " -> " + req.orderStatus().name().replace('_', ' '),
            "Order status updated to " + req.orderStatus().name().replace('_', ' ')
                + (delivery != null ? " (Delivery: " + delivery.getStatus().name().replace('_', ' ') + ")." : ".")
        );

        return dtoMapper.toOrderResponse(order, payment, delivery);
    }

    @Transactional(readOnly = true)
    public List<PaymentAdminResponse> getAllPayments() {
        return paymentRepository.findAll().stream()
            .sorted((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()))
            .map(dtoMapper::toPaymentAdminResponse)
            .toList();
    }

    @Transactional
    public PaymentAdminResponse refundPayment(Long paymentId, String reason) {
        Payment payment = paymentRepository.findById(paymentId)
            .orElseThrow(() -> new ResourceNotFoundException("Payment record not found."));

        if (payment.getStatus() != PaymentStatus.PAID) {
            throw new ConflictException("Only PAID transactions can be refunded (current status: "
                + payment.getStatus() + ").");
        }

        payment.setStatus(PaymentStatus.REFUNDED);
        payment.setSimulationNote("SIMULATED REFUND ISSUED: "
            + (reason != null && !reason.isBlank() ? reason.trim() : "Admin initiated sandbox refund."));
        payment = paymentRepository.save(payment);

        Order order = payment.getOrder();
        order.setStatus(OrderStatus.CANCELLED);
        orderRepository.save(order);

        deliveryRepository.findByOrderIdWithDetails(order.getId()).ifPresent(d -> {
            d.setStatus(DeliveryStatus.CANCELLED);
            deliveryRepository.save(d);
        });

        notificationService.notifyUser(
            order.getUser(), order.getGroupOrder(), order, NotificationType.PAYMENT_UPDATE,
            "Simulated refund processed for " + order.getOrderNumber(),
            "Refund of ₹" + payment.getAmount() + " recorded in simulated payment gateway."
        );

        return dtoMapper.toPaymentAdminResponse(payment);
    }

    private DeliveryStatus mapOrderStatusToDeliveryStatus(OrderStatus status) {
        return switch (status) {
            case PENDING_PAYMENT, CONFIRMED, SUBMITTED_TO_STORE, ACCEPTED -> DeliveryStatus.SCHEDULED;
            case PACKING -> DeliveryStatus.PACKING;
            case DISPATCHED -> DeliveryStatus.DISPATCHED;
            case READY_FOR_PICKUP -> DeliveryStatus.AT_PICKUP_POINT;
            case OUT_FOR_DELIVERY -> DeliveryStatus.OUT_FOR_DOORSTEP;
            case COMPLETED -> DeliveryStatus.COMPLETED;
            case CANCELLED -> DeliveryStatus.CANCELLED;
        };
    }
}
