package com.groupcart;

import static org.assertj.core.api.Assertions.assertThat;

import com.groupcart.dto.request.AutoMatchGroupRequest;
import com.groupcart.dto.request.CreateGroupOrderRequest;
import com.groupcart.dto.request.JoinGroupOrderRequest;
import com.groupcart.dto.response.GroupMatchResultResponse;
import com.groupcart.dto.response.GroupOrderResponse;
import com.groupcart.entity.*;
import com.groupcart.entity.enums.DeliveryAllocationMethod;
import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.Role;
import com.groupcart.repository.*;
import com.groupcart.service.GroupMatchingService;
import com.groupcart.service.GroupOrderService;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class GroupMatchingConcurrencyTest {

    @Autowired private GroupOrderService groupOrderService;
    @Autowired private GroupMatchingService groupMatchingService;
    @Autowired private CommunityRepository communityRepository;
    @Autowired private StoreRepository storeRepository;
    @Autowired private PickupPointRepository pickupPointRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private GroupOrderRepository groupOrderRepository;
    @Autowired private GroupMemberRepository groupMemberRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private CartRepository cartRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private DeliveryRepository deliveryRepository;
    @Autowired private PaymentRepository paymentRepository;
    @Autowired private AddressRepository addressRepository;
    @Autowired private ProductRepository productRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private Community community;
    private Store store;
    private PickupPoint pickupPoint;
    private User creator;
    private List<User> contenders;

    @BeforeEach
    void setup() {
        notificationRepository.deleteAll();
        deliveryRepository.deleteAll();
        paymentRepository.deleteAll();
        orderRepository.deleteAll();
        groupMemberRepository.deleteAll();
        groupOrderRepository.deleteAll();
        cartRepository.deleteAll();
        addressRepository.deleteAll();
        productRepository.deleteAll();
        pickupPointRepository.deleteAll();
        storeRepository.deleteAll();
        userRepository.deleteAll();
        communityRepository.deleteAll();

        community = new Community();
        community.setCode("CONC-01");
        community.setName("Oakridge Concurrency Zone");
        community.setCity("Portland");
        community.setPostalCode("97205");
        community.setZoneName("Westside Zone");
        community.setCenterLatitude(new BigDecimal("45.523"));
        community.setCenterLongitude(new BigDecimal("-122.696"));
        community = communityRepository.save(community);

        store = new Store();
        store.setCode("CONC-STORE");
        store.setName("Oakridge Fresh");
        store.setDescription("Store");
        store.setCommunity(community);
        store.setAddressText("100 Main St");
        store.setMinimumOrderValue(new BigDecimal("25.00"));
        store.setBaseDeliveryFee(new BigDecimal("6.00"));
        store.setDoorstepSurcharge(new BigDecimal("2.00"));
        store.setMaxGroupMembersDefault(2);
        store.setOpeningHours("08:00-22:00");
        store = storeRepository.save(store);

        pickupPoint = new PickupPoint();
        pickupPoint.setCommunity(community);
        pickupPoint.setName("Clubhouse Hub");
        pickupPoint.setLandmark("Lobby");
        pickupPoint.setAddressText("100 Oakridge Way");
        pickupPoint.setInstructions("Locker 1");
        pickupPoint.setMaxDailyCapacity(40);
        pickupPoint = pickupPointRepository.save(pickupPoint);

        creator = createUser("creator@conc.local");
        contenders = new ArrayList<>();
        for (int i = 1; i <= 5; i++) {
            contenders.add(createUser("user" + i + "@conc.local"));
        }
    }

    @Test
    void explicitConcurrentJoinsRespectExactGroupCapacity() throws Exception {
        GroupOrderResponse created = groupOrderService.createGroupOrder(
            creator,
            new CreateGroupOrderRequest(
                "2-Slot Group",
                store.getId(),
                community.getId(),
                DeliveryMethod.COMMON_PICKUP,
                DeliveryAllocationMethod.EQUAL,
                pickupPoint.getId(),
                null,
                2,
                6
            )
        );

        int threads = 5;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger succeeded = new AtomicInteger(0);
        AtomicInteger rejected = new AtomicInteger(0);

        List<Future<?>> futures = new ArrayList<>();
        for (User contender : contenders) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                start.await(5, TimeUnit.SECONDS);
                try {
                    groupOrderService.joinGroup(created.id(), contender, new JoinGroupOrderRequest(null));
                    succeeded.incrementAndGet();
                } catch (Exception ex) {
                    rejected.incrementAndGet();
                }
                return null;
            }));
        }

        assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
        start.countDown();
        for (Future<?> f : futures) {
            f.get(15, TimeUnit.SECONDS);
        }
        pool.shutdown();

        GroupOrderResponse finalGroup = groupOrderService.getGroupById(created.id(), creator.getId(), false);
        assertThat(succeeded.get()).isEqualTo(1);
        assertThat(rejected.get()).isEqualTo(4);
        assertThat(finalGroup.memberCount()).isEqualTo(2);
        assertThat(finalGroup.estimatedSharePerMember()).isEqualByComparingTo("3.00");
    }

    @Test
    void simultaneousAutoMatchNeverOversubscribesAndAutoCreatesFallbackGroup() throws Exception {
        GroupOrderResponse existing = groupOrderService.createGroupOrder(
            creator,
            new CreateGroupOrderRequest(
                "Limited 2-Seat AutoMatch Group",
                store.getId(),
                community.getId(),
                DeliveryMethod.COMMON_PICKUP,
                DeliveryAllocationMethod.EQUAL,
                pickupPoint.getId(),
                null,
                2,
                6
            )
        );

        int threads = 3;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<GroupMatchResultResponse>> futures = new ArrayList<>();

        for (int i = 0; i < threads; i++) {
            User u = contenders.get(i);
            futures.add(pool.submit(() -> {
                ready.countDown();
                start.await(5, TimeUnit.SECONDS);
                return groupMatchingService.autoMatchAndJoin(
                    u,
                    new AutoMatchGroupRequest(
                        store.getId(),
                        community.getId(),
                        DeliveryMethod.COMMON_PICKUP,
                        pickupPoint.getId(),
                        null,
                        true
                    )
                );
            }));
        }

        assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
        start.countDown();

        List<GroupMatchResultResponse> results = new ArrayList<>();
        for (Future<GroupMatchResultResponse> f : futures) {
            results.add(f.get(15, TimeUnit.SECONDS));
        }
        pool.shutdown();

        GroupOrderResponse updatedExisting = groupOrderService.getGroupById(existing.id(), creator.getId(), false);
        assertThat(updatedExisting.memberCount()).isEqualTo(2);
        assertThat(results).hasSize(3);
        assertThat(results.stream().filter(r -> r.groupOrder() != null && r.groupOrder().id().equals(existing.id())).count())
            .isEqualTo(1);
        assertThat(groupOrderRepository.count()).isGreaterThanOrEqualTo(2L);
    }

    private User createUser(String email) {
        User u = new User();
        u.setFullName(email.split("@")[0]);
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode("Password@123"));
        u.setPhone("+15035550111");
        u.setRole(Role.CUSTOMER);
        u.setPrimaryCommunity(community);
        return userRepository.save(u);
    }
}
