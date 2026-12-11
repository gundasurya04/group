package com.groupcart.service;

import com.groupcart.dto.request.AutoMatchGroupRequest;
import com.groupcart.dto.request.CreateGroupOrderRequest;
import com.groupcart.dto.response.GroupMatchResultResponse;
import com.groupcart.dto.response.GroupOrderResponse;
import com.groupcart.entity.*;
import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.GroupMemberStatus;
import com.groupcart.entity.enums.GroupOrderStatus;
import com.groupcart.entity.enums.Role;
import com.groupcart.exception.BadRequestException;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Implements the Smart Neighbourhood-Based Group Matching Algorithm in Java.
 * Evaluates all 7 compatibility dimensions and executes pessimistic-locked joins
 * in isolated transactions so concurrent requests safely fall back to next candidates.
 */
@Service
public class GroupMatchingService {

    private final GroupOrderRepository groupOrderRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final StoreRepository storeRepository;
    private final CommunityRepository communityRepository;
    private final PickupPointRepository pickupPointRepository;
    private final CartRepository cartRepository;
    private final GroupOrderService groupOrderService;
    private final GroupPricingService groupPricingService;
    private final DtoMapper dtoMapper;
    private final TransactionTemplate newTxTemplate;

    public GroupMatchingService(
        GroupOrderRepository groupOrderRepository,
        GroupMemberRepository groupMemberRepository,
        StoreRepository storeRepository,
        CommunityRepository communityRepository,
        PickupPointRepository pickupPointRepository,
        CartRepository cartRepository,
        GroupOrderService groupOrderService,
        GroupPricingService groupPricingService,
        DtoMapper dtoMapper,
        PlatformTransactionManager txManager
    ) {
        this.groupOrderRepository = groupOrderRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.storeRepository = storeRepository;
        this.communityRepository = communityRepository;
        this.pickupPointRepository = pickupPointRepository;
        this.cartRepository = cartRepository;
        this.groupOrderService = groupOrderService;
        this.groupPricingService = groupPricingService;
        this.dtoMapper = dtoMapper;
        this.newTxTemplate = new TransactionTemplate(txManager);
        this.newTxTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @Transactional(readOnly = true)
    public GroupMatchResultResponse previewMatch(User user, AutoMatchGroupRequest req) {
        MatchContext ctx = buildMatchContext(user, req);
        List<GroupOrder> ranked = findAndRankCandidates(user, ctx);

        Optional<GroupOrder> alreadyJoined = findExistingMembershipGroup(user.getId(), ranked);
        if (alreadyJoined.isPresent()) {
            GroupOrder g = alreadyJoined.get();
            return new GroupMatchResultResponse(
                true, false, "EXISTING_MEMBERSHIP",
                "You are already a member of matching group " + g.getGroupCode() + ".",
                ranked.size(),
                buildMatchedCriteria(g, ctx.community()),
                dtoMapper.toGroupOrderResponse(g, groupMemberRepository.findActiveByGroupOrderId(g.getId()),
                    user.getId(), user.getRole() == Role.ADMIN)
            );
        }

        List<GroupOrder> joinable = filterJoinableByUser(user.getId(), ranked);
        if (joinable.isEmpty()) {
            return new GroupMatchResultResponse(
                false, false, "NO_MATCH_FOUND",
                "No open compatible group found in " + ctx.community().getName()
                    + " (" + ctx.community().getZoneName() + ") for " + ctx.store().getName()
                    + ". You can create a new neighbourhood group!",
                ranked.size(),
                List.of(),
                null
            );
        }

        GroupOrder best = joinable.get(0);
        return new GroupMatchResultResponse(
            true, false, "BEST_CANDIDATE_PREVIEW",
            buildExplanation(best, ctx),
            joinable.size(),
            buildMatchedCriteria(best, ctx.community()),
            dtoMapper.toGroupOrderResponse(best, groupMemberRepository.findActiveByGroupOrderId(best.getId()),
                user.getId(), user.getRole() == Role.ADMIN)
        );
    }

    /**
     * Finds the best compatible neighbourhood group and atomically joins it under
     * MySQL PESSIMISTIC_WRITE locking. Retries next candidate on capacity race.
     */
    public GroupMatchResultResponse autoMatchAndJoin(User user, AutoMatchGroupRequest req) {
        MatchContext ctx = newTxTemplate.execute(status -> buildMatchContext(user, req));
        List<GroupOrder> ranked = newTxTemplate.execute(status -> findAndRankCandidates(user, ctx));

        if (ctx == null || ranked == null) {
            throw new IllegalStateException("Failed to initialize group matching context.");
        }

        Optional<GroupOrder> existingMembership = newTxTemplate.execute(status ->
            findExistingMembershipGroup(user.getId(), ranked));
        if (existingMembership != null && existingMembership.isPresent()) {
            GroupOrder existing = existingMembership.get();
            GroupOrderResponse dto = newTxTemplate.execute(status ->
                groupOrderService.getGroupById(existing.getId(), user.getId(), user.getRole() == Role.ADMIN));
            return new GroupMatchResultResponse(
                true, false, "EXISTING_MEMBERSHIP",
                "You are already joined in matching group " + existing.getGroupCode() + ".",
                ranked.size(),
                buildMatchedCriteria(existing, ctx.community()),
                dto
            );
        }

        List<GroupOrder> joinable = newTxTemplate.execute(status -> filterJoinableByUser(user.getId(), ranked));
        int evaluatedCount = joinable != null ? joinable.size() : 0;

        if (joinable != null) {
            for (GroupOrder candidate : joinable) {
                GroupOrderService.JoinAttemptResult attempt = newTxTemplate.execute(status ->
                    groupOrderService.joinGroupWithPessimisticLock(
                        candidate.getId(), user.getId(), req.addressId(), false));

                if (attempt != null && attempt.joined()) {
                    return new GroupMatchResultResponse(
                        true, false, "NEIGHBOURHOOD_AUTO_MATCH",
                        buildExplanation(candidate, ctx),
                        evaluatedCount,
                        buildMatchedCriteria(candidate, ctx.community()),
                        attempt.response()
                    );
                }
            }
        }

        boolean shouldCreate = req.createIfNoMatch() == null || Boolean.TRUE.equals(req.createIfNoMatch());
        if (!shouldCreate) {
            return new GroupMatchResultResponse(
                false, false, "NO_MATCH_FOUND",
                "No open compatible group currently has seats available.",
                evaluatedCount,
                List.of(),
                null
            );
        }

        GroupOrderResponse created = newTxTemplate.execute(status -> groupOrderService.createGroupOrder(
            user,
            new CreateGroupOrderRequest(
                null,
                ctx.store().getId(),
                ctx.community().getId(),
                req.deliveryMethod(),
                ctx.store().getDefaultAllocationMethod(),
                ctx.pickupPoint() != null ? ctx.pickupPoint().getId() : null,
                req.addressId(),
                ctx.store().getMaxGroupMembersDefault(),
                6
            )
        ));

        return new GroupMatchResultResponse(
            false, true, "AUTO_CREATED_NEW_GROUP",
            "No open compatible group matched your filters, so we started a new neighbourhood group "
                + (created != null ? created.groupCode() : "") + " for " + ctx.community().getName() + ".",
            evaluatedCount,
            List.of(
                "Neighbourhood: " + ctx.community().getName(),
                "Store: " + ctx.store().getName(),
                "Delivery method: " + req.deliveryMethod().name(),
                ctx.pickupPoint() != null ? "Pickup point: " + ctx.pickupPoint().getName() : "Doorstep consolidated route"
            ),
            created
        );
    }

    private MatchContext buildMatchContext(User user, AutoMatchGroupRequest req) {
        Store store = storeRepository.findById(req.storeId())
            .orElseThrow(() -> new ResourceNotFoundException("Store not found."));
        if (!Boolean.TRUE.equals(store.getActive())) {
            throw new BadRequestException("Selected store is currently inactive.");
        }

        Long communityId = req.communityId() != null
            ? req.communityId()
            : (user.getPrimaryCommunity() != null ? user.getPrimaryCommunity().getId() : store.getCommunity().getId());
        Community community = communityRepository.findById(communityId)
            .orElseThrow(() -> new ResourceNotFoundException("Community not found."));

        PickupPoint pickupPoint = null;
        if (req.deliveryMethod() == DeliveryMethod.COMMON_PICKUP && req.pickupPointId() != null) {
            pickupPoint = pickupPointRepository.findById(req.pickupPointId())
                .orElseThrow(() -> new ResourceNotFoundException("Pickup point not found."));
            if (!Boolean.TRUE.equals(pickupPoint.getActive())) {
                throw new BadRequestException("Selected pickup point is inactive.");
            }
            if (!pickupPoint.getCommunity().getZoneName().equalsIgnoreCase(community.getZoneName())) {
                throw new BadRequestException("Selected pickup point is outside your neighbourhood zone.");
            }
        }

        Cart cart = cartRepository.findByUserIdWithItems(user.getId()).orElse(null);
        BigDecimal userCartSubtotal = groupPricingService.computeCartSubtotalForStore(cart, store.getId());
        return new MatchContext(store, community, req.deliveryMethod(), pickupPoint, userCartSubtotal);
    }

    private List<GroupOrder> findAndRankCandidates(User user, MatchContext ctx) {
        List<GroupOrder> candidates = groupOrderRepository.findMatchCandidates(
            ctx.store().getId(),
            ctx.deliveryMethod(),
            List.of(GroupOrderStatus.OPEN, GroupOrderStatus.PENDING_CONFIRMATION),
            LocalDateTime.now().plusMinutes(1),
            ctx.community().getId(),
            ctx.community().getZoneName()
        );

        return candidates.stream()
            .filter(g -> matchesPickupPointRule(g, ctx))
            .sorted(candidateComparator(ctx))
            .toList();
    }

    private boolean matchesPickupPointRule(GroupOrder g, MatchContext ctx) {
        if (ctx.deliveryMethod() == DeliveryMethod.DOORSTEP) {
            return true;
        }
        if (g.getPickupPoint() == null) {
            return false;
        }
        if (ctx.pickupPoint() != null) {
            return g.getPickupPoint().getId().equals(ctx.pickupPoint().getId());
        }
        return g.getPickupPoint().getCommunity().getZoneName().equalsIgnoreCase(ctx.community().getZoneName());
    }

    private Comparator<GroupOrder> candidateComparator(MatchContext ctx) {
        return Comparator
            // 1. Prefer exact community match before neighbouring community in same delivery zone
            .comparing((GroupOrder g) -> !g.getCommunity().getId().equals(ctx.community().getId()))
            // 2. Prefer exact pickup point community when common pickup
            .thenComparing(g -> ctx.deliveryMethod() == DeliveryMethod.COMMON_PICKUP
                && g.getPickupPoint() != null
                && !g.getPickupPoint().getCommunity().getId().equals(ctx.community().getId()))
            // 3. Prefer groups closest to / meeting minimum order threshold (including user's cart)
            .thenComparing(Comparator.comparingDouble((GroupOrder g) -> thresholdScore(g, ctx.userCartSubtotal())).reversed())
            // 4. Prefer more existing members so delivery fee per person is lowest
            .thenComparing(Comparator.comparingInt(GroupOrder::getMemberCount).reversed())
            // 5. Prefer earliest closing time so customer receives groceries sooner
            .thenComparing(GroupOrder::getClosingTime);
    }

    private double thresholdScore(GroupOrder g, BigDecimal userCartSubtotal) {
        if (g.getMinOrderValue().compareTo(BigDecimal.ZERO) <= 0) {
            return 1.0;
        }
        BigDecimal projected = g.getCurrentSubtotal().add(userCartSubtotal);
        double ratio = projected.divide(g.getMinOrderValue(), 4, RoundingMode.HALF_UP).doubleValue();
        return Math.min(1.0, ratio);
    }

    private Optional<GroupOrder> findExistingMembershipGroup(Long userId, List<GroupOrder> ranked) {
        for (GroupOrder g : ranked) {
            Optional<GroupMember> gm = groupMemberRepository.findByGroupOrderIdAndUserId(g.getId(), userId);
            if (gm.isPresent() && gm.get().getStatus() == GroupMemberStatus.JOINED) {
                return Optional.of(g);
            }
        }
        return Optional.empty();
    }

    private List<GroupOrder> filterJoinableByUser(Long userId, List<GroupOrder> ranked) {
        List<GroupOrder> joinable = new ArrayList<>();
        for (GroupOrder g : ranked) {
            Optional<GroupMember> gm = groupMemberRepository.findByGroupOrderIdAndUserId(g.getId(), userId);
            if (gm.isEmpty() || gm.get().getStatus() == GroupMemberStatus.LEFT) {
                joinable.add(g);
            }
        }
        return joinable;
    }

    private List<String> buildMatchedCriteria(GroupOrder g, Community userCommunity) {
        List<String> criteria = new ArrayList<>();
        if (g.getCommunity().getId().equals(userCommunity.getId())) {
            criteria.add("Exact neighbourhood match: " + g.getCommunity().getName());
        } else {
            criteria.add("Compatible delivery zone match: " + g.getCommunity().getZoneName()
                + " (" + g.getCommunity().getName() + ")");
        }
        criteria.add("Same store: " + g.getStore().getName());
        criteria.add("Delivery method: " + g.getDeliveryMethod().name());
        if (g.getPickupPoint() != null) {
            criteria.add("Common pickup point: " + g.getPickupPoint().getName());
        }
        criteria.add("Status: " + g.getStatus().name());
        criteria.add("Open seats: " + (g.getMaxMembers() - g.getMemberCount()) + " of " + g.getMaxMembers());
        return criteria;
    }

    private String buildExplanation(GroupOrder g, MatchContext ctx) {
        boolean exactCommunity = g.getCommunity().getId().equals(ctx.community().getId());
        return "Matched " + g.getGroupCode() + " (" + (exactCommunity ? "same neighbourhood" : "same delivery zone")
            + ", " + g.getMemberCount() + "/" + g.getMaxMembers() + " members, ₹"
            + g.getCurrentSubtotal() + "/₹" + g.getMinOrderValue() + " target).";
    }

    private record MatchContext(
        Store store,
        Community community,
        DeliveryMethod deliveryMethod,
        PickupPoint pickupPoint,
        BigDecimal userCartSubtotal
    ) {}
}
