package com.groupcart.service;

import com.groupcart.entity.Cart;
import com.groupcart.entity.CartItem;
import com.groupcart.entity.GroupMember;
import com.groupcart.entity.GroupOrder;
import com.groupcart.entity.Store;
import com.groupcart.entity.User;
import com.groupcart.entity.enums.DeliveryAllocationMethod;
import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.GroupMemberStatus;
import com.groupcart.entity.enums.GroupOrderStatus;
import com.groupcart.entity.enums.NotificationType;
import com.groupcart.repository.GroupMemberRepository;
import com.groupcart.repository.GroupOrderRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GroupPricingService {

    private final GroupOrderRepository groupOrderRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final NotificationService notificationService;

    public GroupPricingService(
        GroupOrderRepository groupOrderRepository,
        GroupMemberRepository groupMemberRepository,
        NotificationService notificationService
    ) {
        this.groupOrderRepository = groupOrderRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.notificationService = notificationService;
    }

    public BigDecimal computeBaseDeliveryFee(Store store, DeliveryMethod method) {
        BigDecimal fee = store.getBaseDeliveryFee();
        if (method == DeliveryMethod.DOORSTEP && store.getDoorstepSurcharge() != null) {
            fee = fee.add(store.getDoorstepSurcharge());
        }
        return fee.setScale(2, RoundingMode.HALF_UP);
    }

    public BigDecimal computeCartSubtotalForStore(Cart cart, Long storeId) {
        if (cart == null || cart.getStore() == null || !cart.getStore().getId().equals(storeId)) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        BigDecimal total = BigDecimal.ZERO;
        for (CartItem item : cart.getItems()) {
            BigDecimal line = item.getProduct().getPrice()
                .multiply(BigDecimal.valueOf(item.getQuantity()));
            total = total.add(line);
        }
        return total.setScale(2, RoundingMode.HALF_UP);
    }

    /**
     * Recalculates group subtotal, member count, status (OPEN / FULL / PENDING_CONFIRMATION),
     * and member delivery shares using EQUAL, PROPORTIONAL, or ADMIN_CONFIGURED allocation.
     */
    @Transactional
    public GroupOrderStatus recalculateGroupFinancials(GroupOrder group, List<GroupMember> activeMembers) {
        GroupOrderStatus previousStatus = group.getStatus();

        BigDecimal subtotal = activeMembers.stream()
            .map(GroupMember::getCartSubtotalSnapshot)
            .reduce(BigDecimal.ZERO, BigDecimal::add)
            .setScale(2, RoundingMode.HALF_UP);

        int count = activeMembers.size();
        group.setCurrentSubtotal(subtotal);
        group.setMemberCount(count);

        if (count > 0) {
            allocateDeliveryCharges(group, activeMembers, subtotal);
            groupMemberRepository.saveAll(activeMembers);
        }

        if (previousStatus == GroupOrderStatus.OPEN
            || previousStatus == GroupOrderStatus.FULL
            || previousStatus == GroupOrderStatus.PENDING_CONFIRMATION) {
            boolean met = subtotal.compareTo(group.getMinOrderValue()) >= 0;
            if (met) {
                group.setStatus(GroupOrderStatus.PENDING_CONFIRMATION);
            } else if (count >= group.getMaxMembers()) {
                group.setStatus(GroupOrderStatus.FULL);
            } else {
                group.setStatus(GroupOrderStatus.OPEN);
            }
        }

        groupOrderRepository.save(group);
        return previousStatus;
    }

    private void allocateDeliveryCharges(GroupOrder group, List<GroupMember> activeMembers, BigDecimal subtotal) {
        int count = activeMembers.size();
        BigDecimal totalFee = group.getBaseDeliveryFee().setScale(2, RoundingMode.HALF_UP);
        long totalPaise = totalFee.movePointRight(2).longValueExact();

        DeliveryAllocationMethod method = group.getAllocationMethod() != null
            ? group.getAllocationMethod() : DeliveryAllocationMethod.EQUAL;

        if (method == DeliveryAllocationMethod.ADMIN_CONFIGURED && group.getAdminConfiguredShare() != null) {
            BigDecimal fixedShare = group.getAdminConfiguredShare().setScale(2, RoundingMode.HALF_UP);
            for (GroupMember m : activeMembers) {
                m.setDeliveryFeeShare(fixedShare);
            }
            return;
        }

        if (method == DeliveryAllocationMethod.PROPORTIONAL && subtotal.compareTo(BigDecimal.ZERO) > 0) {
            long totalSubPaise = subtotal.movePointRight(2).longValueExact();
            long allocatedPaise = 0L;
            for (int i = 0; i < count; i++) {
                GroupMember m = activeMembers.get(i);
                long sharePaise;
                if (i == count - 1) {
                    sharePaise = totalPaise - allocatedPaise;
                } else {
                    long memberPaise = m.getCartSubtotalSnapshot().setScale(2, RoundingMode.HALF_UP)
                        .movePointRight(2).longValueExact();
                    sharePaise = Math.round(((double) memberPaise / (double) totalSubPaise) * totalPaise);
                    allocatedPaise += sharePaise;
                }
                m.setDeliveryFeeShare(BigDecimal.valueOf(Math.max(0L, sharePaise), 2));
            }
            return;
        }

        // Default EQUAL split with exact paise remainder distribution
        long baseSharePaise = totalPaise / count;
        long remainderPaise = totalPaise % count;
        for (int i = 0; i < count; i++) {
            long paiseForMember = baseSharePaise + (i < remainderPaise ? 1 : 0);
            activeMembers.get(i).setDeliveryFeeShare(BigDecimal.valueOf(paiseForMember, 2));
        }
    }

    @Transactional
    public void syncUserCartToActiveGroups(User user, Cart cart) {
        List<GroupMember> memberships = groupMemberRepository.findActiveMembershipsForUser(
            user.getId(),
            GroupMemberStatus.JOINED,
            List.of(GroupOrderStatus.OPEN, GroupOrderStatus.FULL, GroupOrderStatus.PENDING_CONFIRMATION)
        );

        for (GroupMember membership : memberships) {
            GroupOrder lockedGroup = groupOrderRepository.findByIdForUpdate(membership.getGroupOrder().getId())
                .orElse(null);
            if (lockedGroup == null) continue;
            if (lockedGroup.getStatus() != GroupOrderStatus.OPEN
                && lockedGroup.getStatus() != GroupOrderStatus.FULL
                && lockedGroup.getStatus() != GroupOrderStatus.PENDING_CONFIRMATION) {
                continue;
            }

            List<GroupMember> activeMembers = groupMemberRepository.findActiveByGroupOrderId(lockedGroup.getId());
            BigDecimal newUserSubtotal = computeCartSubtotalForStore(cart, lockedGroup.getStore().getId());

            for (GroupMember m : activeMembers) {
                if (m.getUser().getId().equals(user.getId()) && m.getStatus() == GroupMemberStatus.JOINED) {
                    m.setCartSubtotalSnapshot(newUserSubtotal);
                }
            }

            GroupOrderStatus prevStatus = recalculateGroupFinancials(lockedGroup, activeMembers);
            if ((prevStatus == GroupOrderStatus.OPEN || prevStatus == GroupOrderStatus.FULL)
                && lockedGroup.getStatus() == GroupOrderStatus.PENDING_CONFIRMATION) {
                notificationService.notifyMembers(
                    activeMembers,
                    lockedGroup,
                    NotificationType.THRESHOLD_MET,
                    "Minimum order target reached for " + lockedGroup.getGroupCode() + "!",
                    "Group total reached ₹" + lockedGroup.getCurrentSubtotal()
                        + " (target ₹" + lockedGroup.getMinOrderValue() + "). Confirm & complete payment!",
                    null
                );
            }
        }
    }
}
