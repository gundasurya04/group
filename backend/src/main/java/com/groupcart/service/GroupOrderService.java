package com.groupcart.service;

import com.groupcart.dto.request.CreateGroupOrderRequest;
import com.groupcart.dto.request.JoinGroupOrderRequest;
import com.groupcart.dto.response.GroupOrderResponse;
import com.groupcart.entity.*;
import com.groupcart.entity.enums.*;
import com.groupcart.exception.BadRequestException;
import com.groupcart.exception.ConflictException;
import com.groupcart.exception.ForbiddenException;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GroupOrderService {

    private final GroupOrderRepository groupOrderRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final StoreRepository storeRepository;
    private final CommunityRepository communityRepository;
    private final PickupPointRepository pickupPointRepository;
    private final AddressRepository addressRepository;
    private final CartRepository cartRepository;
    private final UserRepository userRepository;
    private final GroupPricingService groupPricingService;
    private final NotificationService notificationService;
    private final DtoMapper dtoMapper;

    public GroupOrderService(
        GroupOrderRepository groupOrderRepository,
        GroupMemberRepository groupMemberRepository,
        StoreRepository storeRepository,
        CommunityRepository communityRepository,
        PickupPointRepository pickupPointRepository,
        AddressRepository addressRepository,
        CartRepository cartRepository,
        UserRepository userRepository,
        GroupPricingService groupPricingService,
        NotificationService notificationService,
        DtoMapper dtoMapper
    ) {
        this.groupOrderRepository = groupOrderRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.storeRepository = storeRepository;
        this.communityRepository = communityRepository;
        this.pickupPointRepository = pickupPointRepository;
        this.addressRepository = addressRepository;
        this.cartRepository = cartRepository;
        this.userRepository = userRepository;
        this.groupPricingService = groupPricingService;
        this.notificationService = notificationService;
        this.dtoMapper = dtoMapper;
    }

    @Transactional(readOnly = true)
    public List<GroupOrderResponse> listGroups(Long communityId, Long storeId, DeliveryMethod deliveryMethod,
                                               boolean activeOnly, Long currentUserId, boolean isAdmin) {
        List<GroupOrder> groups = groupOrderRepository.searchGroups(
            communityId, storeId, deliveryMethod, activeOnly, LocalDateTime.now()
        );
        return groups.stream()
            .map(g -> dtoMapper.toGroupOrderResponse(
                g, groupMemberRepository.findActiveByGroupOrderId(g.getId()), currentUserId, isAdmin))
            .toList();
    }

    @Transactional(readOnly = true)
    public List<GroupOrderResponse> getMyGroups(User user) {
        boolean isAdmin = user.getRole() == Role.ADMIN;
        return groupMemberRepository.findAllNonLeftByUserId(user.getId()).stream()
            .map(gm -> {
                GroupOrder g = gm.getGroupOrder();
                return dtoMapper.toGroupOrderResponse(
                    g, groupMemberRepository.findActiveByGroupOrderId(g.getId()), user.getId(), isAdmin);
            })
            .toList();
    }

    @Transactional(readOnly = true)
    public GroupOrderResponse getGroupById(Long groupId, Long currentUserId, boolean isAdmin) {
        GroupOrder g = groupOrderRepository.findByIdWithDetails(groupId)
            .orElseThrow(() -> new ResourceNotFoundException("Group order not found."));
        List<GroupMember> members = groupMemberRepository.findActiveByGroupOrderId(groupId);
        return dtoMapper.toGroupOrderResponse(g, members, currentUserId, isAdmin);
    }

    @Transactional
    public GroupOrderResponse createGroupOrder(User creator, CreateGroupOrderRequest req) {
        Store store = storeRepository.findById(req.storeId())
            .orElseThrow(() -> new ResourceNotFoundException("Store not found."));
        if (!Boolean.TRUE.equals(store.getActive())) {
            throw new BadRequestException("Selected store is currently inactive.");
        }

        Community community = resolveCommunity(creator, req.communityId(), store);
        PickupPoint pickupPoint = null;
        if (req.deliveryMethod() == DeliveryMethod.COMMON_PICKUP) {
            if (req.pickupPointId() != null) {
                pickupPoint = pickupPointRepository.findById(req.pickupPointId())
                    .orElseThrow(() -> new ResourceNotFoundException("Selected pickup point not found."));
            } else {
                pickupPoint = pickupPointRepository.findActiveByCommunityId(community.getId()).stream()
                    .findFirst()
                    .orElseThrow(() -> new BadRequestException(
                        "No active common pickup point available in " + community.getName() + "."));
            }
            if (!Boolean.TRUE.equals(pickupPoint.getActive())) {
                throw new BadRequestException("Selected pickup point is inactive.");
            }
            if (!pickupPoint.getCommunity().getZoneName().equalsIgnoreCase(community.getZoneName())) {
                throw new BadRequestException("Selected pickup point is outside your neighbourhood zone.");
            }
        }

        Address memberAddress = resolveOptionalUserAddress(creator, req.addressId(), community);
        int maxMembers = req.maxMembers() != null ? req.maxMembers() : store.getMaxGroupMembersDefault();
        int closingHours = req.closingInHours() != null ? req.closingInHours() : 6;
        DeliveryAllocationMethod allocationMethod = req.allocationMethod() != null
            ? req.allocationMethod() : store.getDefaultAllocationMethod();

        String title = (req.title() != null && !req.title().isBlank())
            ? req.title().trim()
            : community.getName() + " - " + store.getName()
                + (req.deliveryMethod() == DeliveryMethod.COMMON_PICKUP ? " Pickup Pool" : " Doorstep Pool");

        GroupOrder group = new GroupOrder();
        group.setGroupCode(generateUniqueGroupCode(community.getCode()));
        group.setTitle(title);
        group.setCommunity(community);
        group.setStore(store);
        group.setDeliveryMethod(req.deliveryMethod());
        group.setAllocationMethod(allocationMethod);
        group.setAdminConfiguredShare(store.getAdminConfiguredDeliveryShare());
        group.setPickupPoint(pickupPoint);
        group.setCreator(creator);
        group.setStatus(GroupOrderStatus.OPEN);
        group.setMinOrderValue(store.getMinimumOrderValue());
        group.setBaseDeliveryFee(groupPricingService.computeBaseDeliveryFee(store, req.deliveryMethod()));
        group.setMaxMembers(maxMembers);
        group.setClosingTime(LocalDateTime.now().plusHours(closingHours));
        group = groupOrderRepository.save(group);

        Cart cart = cartRepository.findByUserIdWithItems(creator.getId()).orElse(null);
        BigDecimal creatorSubtotal = groupPricingService.computeCartSubtotalForStore(cart, store.getId());

        GroupMember creatorMember = new GroupMember();
        creatorMember.setGroupOrder(group);
        creatorMember.setUser(creator);
        creatorMember.setAddress(memberAddress);
        creatorMember.setCartSubtotalSnapshot(creatorSubtotal);
        creatorMember.setStatus(GroupMemberStatus.JOINED);
        groupMemberRepository.save(creatorMember);

        List<GroupMember> activeMembers = List.of(creatorMember);
        groupPricingService.recalculateGroupFinancials(group, activeMembers);

        notificationService.notifyUser(
            creator, group, null, NotificationType.GROUP_JOINED,
            "Group created: " + group.getGroupCode(),
            "Your neighbourhood group for " + store.getName() + " is live. Share code " + group.getGroupCode()
                + " or let nearby neighbours join."
        );

        return dtoMapper.toGroupOrderResponse(group, activeMembers, creator.getId(), creator.getRole() == Role.ADMIN);
    }

    @Transactional
    public GroupOrderResponse joinGroup(Long groupId, User user, JoinGroupOrderRequest req) {
        JoinAttemptResult result = joinGroupWithPessimisticLock(groupId, user.getId(),
            req != null ? req.addressId() : null, true);
        return result.response();
    }

    @Transactional
    public JoinAttemptResult joinGroupWithPessimisticLock(Long groupId, Long userId, Long addressId,
                                                          boolean throwOnCapacityOrClosed) {
        GroupOrder group = groupOrderRepository.findByIdForUpdate(groupId)
            .orElseThrow(() -> new ResourceNotFoundException("Group order not found."));
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        boolean isAdmin = user.getRole() == Role.ADMIN;

        if (group.getClosingTime().isBefore(LocalDateTime.now())) {
            if (group.getStatus() == GroupOrderStatus.OPEN
                || group.getStatus() == GroupOrderStatus.FULL
                || group.getStatus() == GroupOrderStatus.PENDING_CONFIRMATION) {
                group.setStatus(GroupOrderStatus.CANCELLED);
                groupOrderRepository.save(group);
            }
            if (throwOnCapacityOrClosed) {
                throw new BadRequestException("This group order has passed its closing time.");
            }
            return new JoinAttemptResult(false, "CLOSED", null);
        }

        if (group.getStatus() != GroupOrderStatus.OPEN && group.getStatus() != GroupOrderStatus.PENDING_CONFIRMATION) {
            if (throwOnCapacityOrClosed) {
                throw new ConflictException("This group order is no longer accepting new members (status: "
                    + group.getStatus() + ").");
            }
            return new JoinAttemptResult(false, "INACTIVE", null);
        }

        Optional<GroupMember> existingOpt = groupMemberRepository.findByGroupOrderIdAndUserId(groupId, userId);
        if (existingOpt.isPresent() && existingOpt.get().getStatus() != GroupMemberStatus.LEFT) {
            if (throwOnCapacityOrClosed) {
                throw new ConflictException("You are already a participant in this group order.");
            }
            List<GroupMember> members = groupMemberRepository.findActiveByGroupOrderId(groupId);
            return new JoinAttemptResult(true, "ALREADY_MEMBER",
                dtoMapper.toGroupOrderResponse(group, members, userId, isAdmin));
        }

        if (group.getMemberCount() >= group.getMaxMembers()) {
            if (group.getStatus() == GroupOrderStatus.OPEN) {
                group.setStatus(GroupOrderStatus.FULL);
                groupOrderRepository.save(group);
            }
            if (throwOnCapacityOrClosed) {
                throw new ConflictException("This group order has reached maximum capacity ("
                    + group.getMaxMembers() + " members).");
            }
            return new JoinAttemptResult(false, "FULL", null);
        }

        Address address = resolveOptionalUserAddress(user, addressId, group.getCommunity());
        if (address != null && !address.getCommunity().getZoneName()
            .equalsIgnoreCase(group.getCommunity().getZoneName())) {
            throw new BadRequestException("Selected address is outside the compatible delivery zone ("
                + group.getCommunity().getZoneName() + ").");
        }

        Cart cart = cartRepository.findByUserIdWithItems(userId).orElse(null);
        BigDecimal userCartSubtotal = groupPricingService.computeCartSubtotalForStore(cart, group.getStore().getId());

        GroupMember member = existingOpt.orElseGet(GroupMember::new);
        member.setGroupOrder(group);
        member.setUser(user);
        member.setAddress(address);
        member.setCartSubtotalSnapshot(userCartSubtotal);
        member.setStatus(GroupMemberStatus.JOINED);
        groupMemberRepository.save(member);

        List<GroupMember> activeMembers = groupMemberRepository.findActiveByGroupOrderId(groupId);
        GroupOrderStatus prevStatus = groupPricingService.recalculateGroupFinancials(group, activeMembers);

        BigDecimal myShare = activeMembers.stream()
            .filter(m -> m.getUser().getId().equals(userId))
            .findFirst()
            .map(GroupMember::getDeliveryFeeShare)
            .orElse(group.getBaseDeliveryFee());

        notificationService.notifyUser(
            user, group, null, NotificationType.GROUP_JOINED,
            "Joined group " + group.getGroupCode(),
            "You joined " + group.getTitle() + ". Estimated delivery share is ₹" + myShare + "."
        );

        if (!group.getCreator().getId().equals(userId)) {
            notificationService.notifyUser(
                group.getCreator(), group, null, NotificationType.GROUP_JOINED,
                "New neighbour joined " + group.getGroupCode(),
                group.getMemberCount() + "/" + group.getMaxMembers()
                    + " members joined. Delivery expenses updated for everyone!"
            );
        }

        if ((prevStatus == GroupOrderStatus.OPEN || prevStatus == GroupOrderStatus.FULL)
            && group.getStatus() == GroupOrderStatus.PENDING_CONFIRMATION) {
            notificationService.notifyMembers(
                activeMembers, group, NotificationType.THRESHOLD_MET,
                "Minimum order target reached on " + group.getGroupCode() + "!",
                "Group total reached ₹" + group.getCurrentSubtotal() + " (target ₹"
                    + group.getMinOrderValue() + "). Proceed to confirm & complete payment.",
                null
            );
        }

        return new JoinAttemptResult(true, "JOINED", dtoMapper.toGroupOrderResponse(group, activeMembers, userId, isAdmin));
    }

    @Transactional
    public GroupOrderResponse leaveGroup(Long groupId, User user) {
        GroupOrder group = groupOrderRepository.findByIdForUpdate(groupId)
            .orElseThrow(() -> new ResourceNotFoundException("Group order not found."));

        if (group.getStatus() != GroupOrderStatus.OPEN
            && group.getStatus() != GroupOrderStatus.FULL
            && group.getStatus() != GroupOrderStatus.PENDING_CONFIRMATION) {
            throw new ConflictException("Cannot leave a group that is already " + group.getStatus() + ".");
        }

        GroupMember member = groupMemberRepository.findByGroupOrderIdAndUserId(groupId, user.getId())
            .orElseThrow(() -> new ResourceNotFoundException("You are not a member of this group."));

        if (member.getStatus() == GroupMemberStatus.CHECKED_OUT) {
            throw new ForbiddenException("Cannot leave after completing payment confirmation.");
        }
        if (member.getStatus() == GroupMemberStatus.LEFT) {
            throw new BadRequestException("You have already left this group.");
        }

        member.setStatus(GroupMemberStatus.LEFT);
        member.setCartSubtotalSnapshot(BigDecimal.ZERO);
        member.setDeliveryFeeShare(BigDecimal.ZERO);
        groupMemberRepository.save(member);

        List<GroupMember> activeMembers = groupMemberRepository.findActiveByGroupOrderId(groupId);
        if (activeMembers.isEmpty()) {
            group.setStatus(GroupOrderStatus.CANCELLED);
            group.setCurrentSubtotal(BigDecimal.ZERO);
            group.setMemberCount(0);
            groupOrderRepository.save(group);
        } else {
            groupPricingService.recalculateGroupFinancials(group, activeMembers);
        }

        return dtoMapper.toGroupOrderResponse(group, activeMembers, user.getId(), user.getRole() == Role.ADMIN);
    }

    private Community resolveCommunity(User user, Long requestedCommunityId, Store store) {
        Long targetId = requestedCommunityId != null
            ? requestedCommunityId
            : (user.getPrimaryCommunity() != null ? user.getPrimaryCommunity().getId() : store.getCommunity().getId());
        Community community = communityRepository.findById(targetId)
            .orElseThrow(() -> new ResourceNotFoundException("Community not found."));
        if (!Boolean.TRUE.equals(community.getActive())) {
            throw new BadRequestException("Selected community is not active.");
        }
        return community;
    }

    private Address resolveOptionalUserAddress(User user, Long addressId, Community groupCommunity) {
        if (addressId != null) {
            return addressRepository.findByIdAndUserIdWithCommunity(addressId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Address not found for user."));
        }
        return addressRepository.findByUserIdWithCommunity(user.getId()).stream()
            .filter(a -> a.getCommunity().getId().equals(groupCommunity.getId()))
            .findFirst()
            .or(() -> addressRepository.findByUserIdWithCommunity(user.getId()).stream()
                .filter(a -> Boolean.TRUE.equals(a.getIsDefault())).findFirst())
            .orElse(null);
    }

    private String generateUniqueGroupCode(String communityCode) {
        String prefix = communityCode.split("-")[0];
        String code;
        do {
            String suffix = UUID.randomUUID().toString().substring(0, 5).toUpperCase();
            code = "GRP-" + prefix + "-" + suffix;
        } while (groupOrderRepository.existsByGroupCode(code));
        return code;
    }

    public record JoinAttemptResult(boolean joined, String outcome, GroupOrderResponse response) {}
}
