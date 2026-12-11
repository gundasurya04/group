package com.groupcart.service;

import com.groupcart.dto.request.CheckoutRequest;
import com.groupcart.dto.response.OrderResponse;
import com.groupcart.entity.*;
import com.groupcart.entity.enums.*;
import com.groupcart.exception.BadRequestException;
import com.groupcart.exception.ConflictException;
import com.groupcart.exception.ForbiddenException;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CheckoutService {

    private final GroupOrderRepository groupOrderRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final CartRepository cartRepository;
    private final ProductRepository productRepository;
    private final AddressRepository addressRepository;
    private final PickupPointRepository pickupPointRepository;
    private final OrderRepository orderRepository;
    private final GroupPricingService groupPricingService;
    private final PaymentService paymentService;
    private final DeliveryService deliveryService;
    private final NotificationService notificationService;
    private final DtoMapper dtoMapper;

    public CheckoutService(
        GroupOrderRepository groupOrderRepository,
        GroupMemberRepository groupMemberRepository,
        CartRepository cartRepository,
        ProductRepository productRepository,
        AddressRepository addressRepository,
        PickupPointRepository pickupPointRepository,
        OrderRepository orderRepository,
        GroupPricingService groupPricingService,
        PaymentService paymentService,
        DeliveryService deliveryService,
        NotificationService notificationService,
        DtoMapper dtoMapper
    ) {
        this.groupOrderRepository = groupOrderRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.cartRepository = cartRepository;
        this.productRepository = productRepository;
        this.addressRepository = addressRepository;
        this.pickupPointRepository = pickupPointRepository;
        this.orderRepository = orderRepository;
        this.groupPricingService = groupPricingService;
        this.paymentService = paymentService;
        this.deliveryService = deliveryService;
        this.notificationService = notificationService;
        this.dtoMapper = dtoMapper;
    }

    @Transactional
    public OrderResponse checkout(User user, CheckoutRequest req) {
        GroupOrder group = groupOrderRepository.findByIdForUpdate(req.groupOrderId())
            .orElseThrow(() -> new ResourceNotFoundException("Group order not found."));

        if (group.getStatus() == GroupOrderStatus.CANCELLED
            || group.getStatus() == GroupOrderStatus.SUBMITTED
            || group.getStatus() == GroupOrderStatus.COMPLETED) {
            throw new ConflictException("Group order is closed for checkout (status: " + group.getStatus() + ").");
        }

        GroupMember member = groupMemberRepository.findByGroupOrderIdAndUserId(group.getId(), user.getId())
            .orElseThrow(() -> new ForbiddenException("Join this group order before checking out."));

        if (member.getStatus() == GroupMemberStatus.CHECKED_OUT) {
            throw new ConflictException("You have already checked out in this group order.");
        }
        if (member.getStatus() == GroupMemberStatus.LEFT) {
            throw new BadRequestException("Re-join the group order before checking out.");
        }

        if (req.deliveryMethod() != group.getDeliveryMethod()) {
            throw new BadRequestException(
                "Delivery method mismatch. This group uses " + group.getDeliveryMethod().name() + "."
            );
        }

        PickupPoint pickupPoint = null;
        Address deliveryAddress = null;
        if (req.deliveryMethod() == DeliveryMethod.COMMON_PICKUP) {
            pickupPoint = group.getPickupPoint();
            if (req.pickupPointId() != null && pickupPoint != null
                && !req.pickupPointId().equals(pickupPoint.getId())) {
                throw new BadRequestException("Selected pickup point does not match the group's common pickup point.");
            }
            if (pickupPoint == null && req.pickupPointId() != null) {
                pickupPoint = pickupPointRepository.findById(req.pickupPointId())
                    .orElseThrow(() -> new ResourceNotFoundException("Pickup point not found."));
            }
            if (pickupPoint == null) {
                throw new BadRequestException("A common pickup point is required for common pickup orders.");
            }
        } else {
            Long addrId = req.addressId() != null ? req.addressId()
                : (member.getAddress() != null ? member.getAddress().getId() : null);
            if (addrId != null) {
                deliveryAddress = addressRepository.findByIdAndUserIdWithCommunity(addrId, user.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Delivery address not found."));
            } else {
                deliveryAddress = addressRepository.findByUserIdWithCommunity(user.getId()).stream()
                    .filter(a -> Boolean.TRUE.equals(a.getIsDefault()))
                    .findFirst()
                    .orElseThrow(() -> new BadRequestException(
                        "Please select or add a doorstep delivery address before checking out."));
            }
            if (!deliveryAddress.getCommunity().getZoneName()
                .equalsIgnoreCase(group.getCommunity().getZoneName())) {
                throw new BadRequestException("Delivery address is outside the group's delivery zone.");
            }
        }

        Cart cart = cartRepository.findByUserIdWithItems(user.getId())
            .orElseThrow(() -> new BadRequestException("Your shopping cart is empty."));

        if (cart.getItems().isEmpty() || cart.getStore() == null) {
            throw new BadRequestException("Your shopping cart is empty.");
        }
        if (!cart.getStore().getId().equals(group.getStore().getId())) {
            throw new BadRequestException(
                "Your cart has items from " + cart.getStore().getName() + ", but this group is for "
                    + group.getStore().getName() + "."
            );
        }

        BigDecimal itemsSubtotal = BigDecimal.ZERO;
        List<OrderItem> orderItems = new ArrayList<>();

        for (CartItem ci : cart.getItems()) {
            Product product = productRepository.findByIdForUpdate(ci.getProduct().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Product no longer exists."));
            if (!Boolean.TRUE.equals(product.getActive())) {
                throw new BadRequestException("Product '" + product.getName() + "' is no longer active.");
            }
            if (product.getStockQuantity() < ci.getQuantity()) {
                throw new ConflictException("Insufficient stock for '" + product.getName() + "' ("
                    + product.getStockQuantity() + " available).");
            }

            product.setStockQuantity(product.getStockQuantity() - ci.getQuantity());
            productRepository.save(product);

            BigDecimal unitPrice = product.getPrice().setScale(2, RoundingMode.HALF_UP);
            BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(ci.getQuantity()))
                .setScale(2, RoundingMode.HALF_UP);
            itemsSubtotal = itemsSubtotal.add(lineTotal);

            OrderItem oi = new OrderItem();
            oi.setProduct(product);
            oi.setProductNameSnapshot(product.getName());
            oi.setUnitLabelSnapshot(product.getUnitLabel());
            oi.setQuantity(ci.getQuantity());
            oi.setUnitPrice(unitPrice);
            oi.setLineTotal(lineTotal);
            orderItems.add(oi);
        }

        itemsSubtotal = itemsSubtotal.setScale(2, RoundingMode.HALF_UP);
        member.setCartSubtotalSnapshot(itemsSubtotal);
        if (deliveryAddress != null) {
            member.setAddress(deliveryAddress);
        }

        List<GroupMember> activeMembers = groupMemberRepository.findActiveByGroupOrderId(group.getId());
        groupPricingService.recalculateGroupFinancials(group, activeMembers);

        if (group.getCurrentSubtotal().compareTo(group.getMinOrderValue()) < 0) {
            throw new BadRequestException(
                "Group minimum order target of ₹" + group.getMinOrderValue() + " is not met yet (current: ₹"
                    + group.getCurrentSubtotal() + "). Add items or wait for neighbours before confirming."
            );
        }

        BigDecimal totalDeliveryShare = member.getDeliveryFeeShare().setScale(2, RoundingMode.HALF_UP);
        BigDecimal doorstepCharge = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal baseDeliveryShare = totalDeliveryShare;

        Store store = group.getStore();
        if (req.deliveryMethod() == DeliveryMethod.DOORSTEP
            && store.getDoorstepSurcharge() != null
            && store.getDoorstepSurcharge().compareTo(BigDecimal.ZERO) > 0
            && group.getBaseDeliveryFee().compareTo(BigDecimal.ZERO) > 0) {
            doorstepCharge = totalDeliveryShare
                .multiply(store.getDoorstepSurcharge())
                .divide(group.getBaseDeliveryFee(), 2, RoundingMode.HALF_UP);
            baseDeliveryShare = totalDeliveryShare.subtract(doorstepCharge).max(BigDecimal.ZERO);
        }

        BigDecimal taxAmount = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        if (store.getTaxRatePercent() != null && store.getTaxRatePercent().compareTo(BigDecimal.ZERO) > 0) {
            taxAmount = itemsSubtotal.multiply(store.getTaxRatePercent())
                .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        }

        BigDecimal totalAmount = itemsSubtotal
            .add(baseDeliveryShare)
            .add(doorstepCharge)
            .add(taxAmount)
            .setScale(2, RoundingMode.HALF_UP);

        Order order = new Order();
        order.setOrderNumber(generateUniqueOrderNumber());
        order.setGroupOrder(group);
        order.setUser(user);
        order.setStore(store);
        order.setAddress(deliveryAddress);
        order.setPickupPoint(pickupPoint);
        order.setDeliveryMethod(req.deliveryMethod());
        order.setItemsSubtotal(itemsSubtotal);
        order.setDeliveryFeeShare(baseDeliveryShare);
        order.setDoorstepCharge(doorstepCharge);
        order.setTaxAmount(taxAmount);
        order.setTotalAmount(totalAmount);
        order.setStatus(OrderStatus.PENDING_PAYMENT);
        for (OrderItem oi : orderItems) {
            oi.setOrder(order);
            order.getItems().add(oi);
        }
        order = orderRepository.save(order);

        boolean simFailure = Boolean.TRUE.equals(req.simulateFailure());
        Payment payment = paymentService.createAndProcessSimulatedPayment(
            order, req.paymentMethod(), totalAmount, simFailure
        );
        Delivery delivery = deliveryService.createSimulatedDelivery(
            order, group, req.deliveryMethod(), pickupPoint, deliveryAddress
        );

        member.setStatus(GroupMemberStatus.CHECKED_OUT);
        groupMemberRepository.save(member);

        cart.getItems().clear();
        cart.setStore(null);
        cartRepository.save(cart);

        boolean anyUncheckedMember = activeMembers.stream()
            .anyMatch(m -> m.getStatus() == GroupMemberStatus.JOINED);
        if (!anyUncheckedMember && group.getStatus() == GroupOrderStatus.PENDING_CONFIRMATION) {
            group.setStatus(GroupOrderStatus.CONFIRMED);
            groupOrderRepository.save(group);
            notificationService.notifyMembers(
                activeMembers, group, NotificationType.GROUP_LOCKED,
                "Group " + group.getGroupCode() + " confirmed!",
                "All participating neighbours have confirmed. Consolidated store order is ready for submission.",
                null
            );
        }

        notificationService.notifyUser(
            user, group, order,
            simFailure ? NotificationType.PAYMENT_UPDATE : NotificationType.ORDER_CONFIRMED,
            simFailure ? "Order placed - payment pending (" + order.getOrderNumber() + ")"
                : "Order confirmed (" + order.getOrderNumber() + ")",
            simFailure
                ? "Simulated payment declined. Retry payment from My Orders to confirm."
                : "Order total ₹" + totalAmount + " (includes ₹" + totalDeliveryShare
                    + " delivery share). Tracking: " + delivery.getTrackingCode()
        );

        return dtoMapper.toOrderResponse(order, payment, delivery);
    }

    private String generateUniqueOrderNumber() {
        String num;
        do {
            num = "ORD-" + LocalDateTime.now().getYear() + "-"
                + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        } while (orderRepository.existsByOrderNumber(num));
        return num;
    }
}
