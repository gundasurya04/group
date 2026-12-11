package com.groupcart.service;

import com.groupcart.dto.response.*;
import com.groupcart.entity.*;
import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.GroupMemberStatus;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class DtoMapper {

    public CommunityResponse toCommunityResponse(Community c) {
        if (c == null) return null;
        return new CommunityResponse(
            c.getId(), c.getCode(), c.getName(), c.getCommunityType(), c.getCity(),
            c.getPostalCode(), c.getZoneName(),
            c.getCenterLatitude(), c.getCenterLongitude(), c.getActive()
        );
    }

    public UserResponse toUserResponse(User u) {
        return new UserResponse(
            u.getId(), u.getFullName(), u.getEmail(), u.getPhone(),
            u.getRole(), toCommunityResponse(u.getPrimaryCommunity()),
            u.getDeliveryPreference(), u.getNotificationsEnabled(), u.getEnabled()
        );
    }

    public AddressResponse toAddressResponse(Address a) {
        if (a == null) return null;
        return new AddressResponse(
            a.getId(),
            a.getCommunity().getId(),
            a.getCommunity().getName(),
            a.getCommunityType(),
            a.getCommunity().getZoneName(),
            a.getLabel(),
            a.getCommunityNameInput(),
            a.getStreetLine1(),
            a.getStreetLine2(),
            a.getApartmentOrHouse(),
            a.getFlatNumber(),
            a.getLocality(),
            a.getLandmark(),
            a.getPostalCode(),
            a.getIsDefault()
        );
    }

    public String formatAddressSummary(Address a) {
        if (a == null) return null;
        StringBuilder sb = new StringBuilder();
        sb.append(a.getLabel()).append(" - ").append(a.getApartmentOrHouse());
        if (a.getFlatNumber() != null && !a.getFlatNumber().isBlank()) {
            sb.append(" (Flat ").append(a.getFlatNumber()).append(")");
        }
        sb.append(", ").append(a.getStreetLine1());
        if (a.getLocality() != null && !a.getLocality().isBlank()) {
            sb.append(", ").append(a.getLocality());
        }
        sb.append(" (").append(a.getCommunity().getName()).append(" - ").append(a.getPostalCode()).append(")");
        return sb.toString();
    }

    public StoreResponse toStoreResponse(Store s) {
        return new StoreResponse(
            s.getId(), s.getCode(), s.getName(), s.getDescription(),
            s.getCommunity().getId(), s.getCommunity().getName(), s.getCommunity().getZoneName(),
            s.getAddressText(), s.getMinimumOrderValue(), s.getBaseDeliveryFee(),
            s.getDoorstepSurcharge(), s.getTaxRatePercent(), s.getDefaultAllocationMethod(),
            s.getAdminConfiguredDeliveryShare(), s.getMaxGroupMembersDefault(),
            s.getOpeningHours(), s.getActive()
        );
    }

    public PickupPointResponse toPickupPointResponse(PickupPoint p) {
        return new PickupPointResponse(
            p.getId(), p.getCommunity().getId(), p.getCommunity().getName(),
            p.getCommunity().getCommunityType(), p.getCommunity().getZoneName(),
            p.getHubCategory(), p.getName(), p.getLandmark(),
            p.getAddressText(), p.getInstructions(), p.getMaxDailyCapacity(), p.getActive()
        );
    }

    public ProductResponse toProductResponse(Product p) {
        return new ProductResponse(
            p.getId(), p.getStore().getId(), p.getStore().getName(), p.getSku(),
            p.getName(), p.getCategory(), p.getDescription(), p.getUnitLabel(),
            p.getPrice(), p.getMrp(), p.getStockQuantity(), p.getImageUrl(),
            p.getBadge(), p.getActive()
        );
    }

    public CartResponse toCartResponse(Cart cart) {
        List<CartItemResponse> itemDtos = cart.getItems().stream()
            .map(ci -> {
                Product p = ci.getProduct();
                BigDecimal unitPrice = p.getPrice();
                BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(ci.getQuantity()))
                    .setScale(2, RoundingMode.HALF_UP);
                return new CartItemResponse(
                    ci.getId(), p.getId(), p.getSku(), p.getName(), p.getCategory(),
                    p.getUnitLabel(), unitPrice, ci.getQuantity(), p.getStockQuantity(),
                    lineTotal, p.getBadge()
                );
            })
            .toList();

        int totalItems = itemDtos.stream().mapToInt(CartItemResponse::quantity).sum();
        BigDecimal subtotal = itemDtos.stream()
            .map(CartItemResponse::lineTotal)
            .reduce(BigDecimal.ZERO, BigDecimal::add)
            .setScale(2, RoundingMode.HALF_UP);

        Store store = cart.getStore();
        return new CartResponse(
            cart.getId(),
            store != null ? store.getId() : null,
            store != null ? store.getName() : null,
            store != null ? store.getMinimumOrderValue() : null,
            store != null ? store.getBaseDeliveryFee() : null,
            store != null ? store.getDoorstepSurcharge() : null,
            totalItems,
            subtotal,
            itemDtos,
            cart.getUpdatedAt()
        );
    }

    public GroupMemberResponse toGroupMemberResponse(GroupMember gm, Long currentUserId, boolean isAdmin) {
        boolean isSelf = currentUserId != null && gm.getUser().getId().equals(currentUserId);
        String displayName = maskDisplayName(gm.getUser().getFullName(), isSelf || isAdmin);
        String communityLabel = gm.getAddress() != null
            ? gm.getAddress().getCommunity().getName()
            : gm.getGroupOrder().getCommunity().getName();
        return new GroupMemberResponse(
            gm.getId(),
            gm.getUser().getId(),
            displayName,
            communityLabel,
            gm.getCartSubtotalSnapshot(),
            gm.getDeliveryFeeShare(),
            gm.getStatus(),
            isSelf,
            gm.getJoinedAt()
        );
    }

    public GroupOrderResponse toGroupOrderResponse(GroupOrder g, List<GroupMember> activeMembers, Long currentUserId) {
        return toGroupOrderResponse(g, activeMembers, currentUserId, false);
    }

    public GroupOrderResponse toGroupOrderResponse(GroupOrder g, List<GroupMember> activeMembers,
                                                   Long currentUserId, boolean isAdmin) {
        BigDecimal remaining = g.getMinOrderValue().subtract(g.getCurrentSubtotal());
        if (remaining.compareTo(BigDecimal.ZERO) < 0) {
            remaining = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        } else {
            remaining = remaining.setScale(2, RoundingMode.HALF_UP);
        }

        int progressPct = 0;
        if (g.getMinOrderValue().compareTo(BigDecimal.ZERO) > 0) {
            progressPct = g.getCurrentSubtotal()
                .multiply(BigDecimal.valueOf(100))
                .divide(g.getMinOrderValue(), 0, RoundingMode.DOWN)
                .min(BigDecimal.valueOf(100))
                .intValue();
        }

        boolean thresholdMet = g.getCurrentSubtotal().compareTo(g.getMinOrderValue()) >= 0;
        int divisor = Math.max(1, g.getMemberCount());
        BigDecimal estShare = g.getBaseDeliveryFee()
            .divide(BigDecimal.valueOf(divisor), 2, RoundingMode.HALF_UP);

        if (currentUserId != null) {
            for (GroupMember gm : activeMembers) {
                if (gm.getUser().getId().equals(currentUserId)) {
                    estShare = gm.getDeliveryFeeShare();
                    break;
                }
            }
        }

        BigDecimal estSavings = g.getBaseDeliveryFee().subtract(estShare).max(BigDecimal.ZERO)
            .setScale(2, RoundingMode.HALF_UP);

        boolean joinedByCurrentUser = false;
        boolean checkedOutByCurrentUser = false;
        if (currentUserId != null) {
            for (GroupMember gm : activeMembers) {
                if (gm.getUser().getId().equals(currentUserId)) {
                    if (gm.getStatus() == GroupMemberStatus.JOINED) {
                        joinedByCurrentUser = true;
                    } else if (gm.getStatus() == GroupMemberStatus.CHECKED_OUT) {
                        joinedByCurrentUser = true;
                        checkedOutByCurrentUser = true;
                    }
                }
            }
        }

        BigDecimal surcharge = g.getDeliveryMethod() == DeliveryMethod.DOORSTEP
            ? g.getStore().getDoorstepSurcharge()
            : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        boolean creatorIsSelf = currentUserId != null && g.getCreator().getId().equals(currentUserId);

        return new GroupOrderResponse(
            g.getId(),
            g.getGroupCode(),
            g.getTitle(),
            g.getCommunity().getId(),
            g.getCommunity().getName(),
            g.getCommunity().getCommunityType(),
            g.getCommunity().getZoneName(),
            g.getStore().getId(),
            g.getStore().getName(),
            g.getDeliveryMethod(),
            g.getAllocationMethod(),
            g.getAdminConfiguredShare(),
            g.getPickupPoint() != null ? g.getPickupPoint().getId() : null,
            g.getPickupPoint() != null ? g.getPickupPoint().getName() : null,
            g.getPickupPoint() != null ? g.getPickupPoint().getAddressText() : null,
            g.getPickupPoint() != null ? g.getPickupPoint().getInstructions() : null,
            g.getCreator().getId(),
            maskDisplayName(g.getCreator().getFullName(), creatorIsSelf || isAdmin),
            g.getStatus(),
            g.getMinOrderValue(),
            g.getBaseDeliveryFee(),
            surcharge,
            g.getStore().getTaxRatePercent(),
            g.getCurrentSubtotal(),
            remaining,
            progressPct,
            thresholdMet,
            estShare,
            estSavings,
            g.getMemberCount(),
            g.getMaxMembers(),
            g.getClosingTime(),
            joinedByCurrentUser,
            checkedOutByCurrentUser,
            activeMembers.stream().map(gm -> toGroupMemberResponse(gm, currentUserId, isAdmin)).toList(),
            g.getCreatedAt(),
            g.getUpdatedAt()
        );
    }

    public PaymentResponse toPaymentResponse(Payment p) {
        if (p == null) return null;
        return new PaymentResponse(
            p.getId(), p.getTransactionRef(), p.getMethod(), p.getAmount(),
            p.getStatus(), p.getSimulated(), p.getSimulationNote(),
            p.getPaidAt(), p.getCreatedAt()
        );
    }

    public PaymentAdminResponse toPaymentAdminResponse(Payment p) {
        return new PaymentAdminResponse(
            p.getId(),
            p.getOrder().getId(),
            p.getOrder().getOrderNumber(),
            p.getOrder().getUser().getFullName(),
            p.getOrder().getGroupOrder().getGroupCode(),
            p.getMethod(),
            p.getAmount(),
            p.getStatus(),
            p.getTransactionRef(),
            p.getSimulated(),
            p.getPaidAt(),
            p.getCreatedAt()
        );
    }

    public DeliveryResponse toDeliveryResponse(Delivery d) {
        if (d == null) return null;
        return new DeliveryResponse(
            d.getId(),
            d.getOrder().getId(),
            d.getGroupOrder().getId(),
            d.getGroupOrder().getGroupCode(),
            d.getDeliveryMethod(),
            d.getPickupPoint() != null ? d.getPickupPoint().getId() : null,
            d.getPickupPoint() != null ? d.getPickupPoint().getName() : null,
            d.getPickupPoint() != null ? d.getPickupPoint().getAddressText() : null,
            d.getAddress() != null ? d.getAddress().getId() : null,
            formatAddressSummary(d.getAddress()),
            d.getTrackingCode(),
            d.getCourierName(),
            d.getStatus(),
            d.getEstimatedWindow(),
            d.getSimulated(),
            d.getSimulationNote(),
            d.getUpdatedAt()
        );
    }

    public OrderResponse toOrderResponse(Order o, Payment p, Delivery d) {
        List<OrderItemResponse> itemDtos = o.getItems().stream()
            .map(oi -> new OrderItemResponse(
                oi.getId(), oi.getProduct().getId(), oi.getProductNameSnapshot(),
                oi.getUnitLabelSnapshot(), oi.getQuantity(), oi.getUnitPrice(), oi.getLineTotal()
            ))
            .toList();

        return new OrderResponse(
            o.getId(),
            o.getOrderNumber(),
            o.getGroupOrder().getId(),
            o.getGroupOrder().getGroupCode(),
            o.getGroupOrder().getTitle(),
            o.getGroupOrder().getStatus().name(),
            o.getUser().getId(),
            o.getUser().getFullName(),
            o.getStore().getId(),
            o.getStore().getName(),
            o.getDeliveryMethod(),
            o.getPickupPoint() != null ? o.getPickupPoint().getId() : null,
            o.getPickupPoint() != null ? o.getPickupPoint().getName() : null,
            o.getAddress() != null ? o.getAddress().getId() : null,
            formatAddressSummary(o.getAddress()),
            o.getItemsSubtotal(),
            o.getDeliveryFeeShare(),
            o.getDoorstepCharge(),
            o.getTaxAmount(),
            o.getTotalAmount(),
            o.getStatus(),
            itemDtos,
            toPaymentResponse(p),
            toDeliveryResponse(d),
            o.getPlacedAt(),
            o.getUpdatedAt()
        );
    }

    public NotificationResponse toNotificationResponse(Notification n) {
        return new NotificationResponse(
            n.getId(),
            n.getGroupOrder() != null ? n.getGroupOrder().getId() : null,
            n.getOrder() != null ? n.getOrder().getId() : null,
            n.getType(),
            n.getTitle(),
            n.getMessage(),
            n.getIsRead(),
            n.getCreatedAt()
        );
    }

    private String maskDisplayName(String fullName, boolean revealFull) {
        if (fullName == null || fullName.isBlank()) return "Neighbour";
        if (revealFull) return fullName;
        String[] parts = fullName.trim().split("\\s+");
        if (parts.length == 1) return parts[0];
        return parts[0] + " " + Character.toUpperCase(parts[parts.length - 1].charAt(0)) + ".";
    }
}
