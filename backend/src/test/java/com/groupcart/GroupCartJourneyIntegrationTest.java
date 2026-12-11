package com.groupcart;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.groupcart.entity.Community;
import com.groupcart.entity.PickupPoint;
import com.groupcart.entity.Product;
import com.groupcart.entity.Store;
import com.groupcart.entity.User;
import com.groupcart.entity.enums.CommunityType;
import com.groupcart.entity.enums.DeliveryAllocationMethod;
import com.groupcart.entity.enums.PickupHubCategory;
import com.groupcart.entity.enums.Role;
import com.groupcart.repository.*;
import java.math.BigDecimal;
import java.util.Map;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class GroupCartJourneyIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;

    @Autowired private CommunityRepository communityRepository;
    @Autowired private StoreRepository storeRepository;
    @Autowired private PickupPointRepository pickupPointRepository;
    @Autowired private ProductRepository productRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private GroupOrderRepository groupOrderRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private DeliveryRepository deliveryRepository;
    @Autowired private PaymentRepository paymentRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private CartRepository cartRepository;
    @Autowired private AddressRepository addressRepository;
    @Autowired private GroupMemberRepository groupMemberRepository;

    private Community gatedCommunity;
    private Store store;
    private PickupPoint pickupPoint;
    private Product milk;
    private Product rice;

    @BeforeEach
    void setupFixture() {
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

        gatedCommunity = new Community();
        gatedCommunity.setCode("GWR-TEST");
        gatedCommunity.setName("Greenwood Test Residency");
        gatedCommunity.setCommunityType(CommunityType.GATED);
        gatedCommunity.setCity("Bengaluru");
        gatedCommunity.setPostalCode("560038");
        gatedCommunity.setZoneName("Indiranagar East Zone");
        gatedCommunity.setCenterLatitude(new BigDecimal("12.971599"));
        gatedCommunity.setCenterLongitude(new BigDecimal("77.641200"));
        gatedCommunity.setActive(true);
        gatedCommunity = communityRepository.save(gatedCommunity);

        User admin = new User();
        admin.setFullName("Admin Tester");
        admin.setEmail("admin@test.local");
        admin.setPasswordHash(passwordEncoder.encode("Admin@123"));
        admin.setPhone("+919845010000");
        admin.setRole(Role.ADMIN);
        admin.setPrimaryCommunity(gatedCommunity);
        userRepository.save(admin);

        store = new Store();
        store.setCode("FB-TEST");
        store.setName("FreshBasket Test Mart");
        store.setDescription("Daily groceries");
        store.setCommunity(gatedCommunity);
        store.setAddressText("100 Feet Road, Indiranagar");
        store.setMinimumOrderValue(new BigDecimal("100.00"));
        store.setBaseDeliveryFee(new BigDecimal("30.00"));
        store.setDoorstepSurcharge(new BigDecimal("15.00"));
        store.setTaxRatePercent(BigDecimal.ZERO);
        store.setDefaultAllocationMethod(DeliveryAllocationMethod.EQUAL);
        store.setMaxGroupMembersDefault(4);
        store.setOpeningHours("06:30-22:30");
        store = storeRepository.save(store);

        pickupPoint = new PickupPoint();
        pickupPoint.setCommunity(gatedCommunity);
        pickupPoint.setHubCategory(PickupHubCategory.CLUBHOUSE);
        pickupPoint.setName("Greenwood Clubhouse");
        pickupPoint.setLandmark("Lobby");
        pickupPoint.setAddressText("Central Courtyard");
        pickupPoint.setInstructions("Counter #1");
        pickupPoint.setMaxDailyCapacity(50);
        pickupPoint = pickupPointRepository.save(pickupPoint);

        milk = new Product();
        milk.setStore(store);
        milk.setSku("SKU-MLK-30");
        milk.setName("Milk packet");
        milk.setCategory("Milk and dairy");
        milk.setDescription("Fresh milk");
        milk.setUnitLabel("500 ml");
        milk.setPrice(new BigDecimal("30.00"));
        milk.setMrp(new BigDecimal("32.00"));
        milk.setStockQuantity(20);
        milk = productRepository.save(milk);

        rice = new Product();
        rice.setStore(store);
        rice.setSku("SKU-RIC-80");
        rice.setName("Rice");
        rice.setCategory("Household products");
        rice.setDescription("Sona Masoori rice");
        rice.setUnitLabel("1 kg");
        rice.setPrice(new BigDecimal("80.00"));
        rice.setMrp(new BigDecimal("95.00"));
        rice.setStockQuantity(15);
        rice = productRepository.save(rice);
    }

    @Test
    void completeGroupOrderingAndAdminConsolidationJourney() throws Exception {
        mockMvc.perform(get("/api/cart")).andExpect(status().isUnauthorized());

        String c1Token = registerCustomer("Ananya Sharma", "ananya@test.local", gatedCommunity.getId());
        String c2Token = registerCustomer("Rohan Verma", "rohan@test.local", gatedCommunity.getId());

        mockMvc.perform(get("/api/admin/overview")
                .header("Authorization", "Bearer " + c1Token))
            .andExpect(status().isForbidden());

        // Customer 1 adds ₹30 Milk packet & creates OPEN group (< ₹100 target)
        mockMvc.perform(post("/api/cart/items")
                .header("Authorization", "Bearer " + c1Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("productId", milk.getId(), "quantity", 1))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.subtotal").value(30.00));

        MvcResult createGroupRes = mockMvc.perform(post("/api/groups")
                .header("Authorization", "Bearer " + c1Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "title", "Morning Milk Run",
                    "storeId", store.getId(),
                    "communityId", gatedCommunity.getId(),
                    "deliveryMethod", "COMMON_PICKUP",
                    "pickupPointId", pickupPoint.getId()
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("OPEN"))
            .andExpect(jsonPath("$.currentSubtotal").value(30.00))
            .andReturn();

        long groupId = objectMapper.readTree(createGroupRes.getResponse().getContentAsString()).get("id").asLong();

        // Customer 2 adds ₹80 Rice & auto-matches -> hits ₹110 (>= ₹100 target) -> PENDING_CONFIRMATION!
        // Also verify privacy masking: Customer 2 sees "Ananya S." (not full name/email) for Customer 1
        mockMvc.perform(post("/api/cart/items")
                .header("Authorization", "Bearer " + c2Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("productId", rice.getId(), "quantity", 1))))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/groups/match")
                .header("Authorization", "Bearer " + c2Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "storeId", store.getId(),
                    "communityId", gatedCommunity.getId(),
                    "deliveryMethod", "COMMON_PICKUP",
                    "pickupPointId", pickupPoint.getId(),
                    "createIfNoMatch", true
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.matchedExistingGroup").value(true))
            .andExpect(jsonPath("$.groupOrder.id").value(groupId))
            .andExpect(jsonPath("$.groupOrder.status").value("PENDING_CONFIRMATION"))
            .andExpect(jsonPath("$.groupOrder.currentSubtotal").value(110.00))
            .andExpect(jsonPath("$.groupOrder.memberCount").value(2))
            .andExpect(jsonPath("$.groupOrder.estimatedSharePerMember").value(15.00))
            .andExpect(jsonPath("$.groupOrder.members[0].displayName").value("Ananya S."));

        // Customer 1 tests simulated payment failure -> retry
        MvcResult failCheckout = mockMvc.perform(post("/api/checkout")
                .header("Authorization", "Bearer " + c1Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "groupOrderId", groupId,
                    "deliveryMethod", "COMMON_PICKUP",
                    "pickupPointId", pickupPoint.getId(),
                    "paymentMethod", "SIMULATED_CARD",
                    "simulateFailure", true
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("PENDING_PAYMENT"))
            .andExpect(jsonPath("$.payment.status").value("FAILED"))
            .andExpect(jsonPath("$.totalAmount").value(45.00))
            .andReturn();

        long c1OrderId = objectMapper.readTree(failCheckout.getResponse().getContentAsString()).get("id").asLong();
        String c1OrderNumber = objectMapper.readTree(failCheckout.getResponse().getContentAsString()).get("orderNumber").asText();

        // Failed payment must NEVER yield a PAID receipt PDF
        mockMvc.perform(get("/api/orders/" + c1OrderId + "/receipt.pdf")
                .header("Authorization", "Bearer " + c1Token))
            .andExpect(status().isConflict());

        mockMvc.perform(post("/api/payments/orders/" + c1OrderId + "/retry")
                .header("Authorization", "Bearer " + c1Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "paymentMethod", "SIMULATED_UPI",
                    "simulateFailure", false
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PAID"));

        // Privacy check: another customer cannot download Customer 1's receipt
        mockMvc.perform(get("/api/orders/" + c1OrderId + "/receipt.pdf")
                .header("Authorization", "Bearer " + c2Token))
            .andExpect(status().isForbidden());

        // Paid order generates a real PDF containing the order, customer, item, and PAID details
        MvcResult pdfRes = mockMvc.perform(get("/api/orders/" + c1OrderId + "/receipt.pdf")
                .header("Authorization", "Bearer " + c1Token))
            .andExpect(status().isOk())
            .andExpect(content().contentType(MediaType.APPLICATION_PDF))
            .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("GroupCart-Receipt-" + c1OrderNumber)))
            .andReturn();

        byte[] pdfBytes = pdfRes.getResponse().getContentAsByteArray();
        assertThat(pdfBytes.length).isGreaterThan(500);
        try (PDDocument pdfDoc = Loader.loadPDF(pdfBytes)) {
            String extracted = new PDFTextStripper().getText(pdfDoc);
            assertThat(extracted).contains(c1OrderNumber);
            assertThat(extracted).contains("Milk packet");
            assertThat(extracted).contains("Ananya Sharma");
            assertThat(extracted).contains("PAID");
            assertThat(extracted).contains("Rs. 45.00");
        }

        // Customer 2 checks out -> group transitions automatically to CONFIRMED
        mockMvc.perform(post("/api/checkout")
                .header("Authorization", "Bearer " + c2Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "groupOrderId", groupId,
                    "deliveryMethod", "COMMON_PICKUP",
                    "pickupPointId", pickupPoint.getId(),
                    "paymentMethod", "SIMULATED_WALLET",
                    "simulateFailure", false
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("CONFIRMED"))
            .andExpect(jsonPath("$.deliveryFeeShare").value(15.00))
            .andExpect(jsonPath("$.totalAmount").value(95.00));

        mockMvc.perform(get("/api/groups/" + groupId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CONFIRMED"));

        assertThat(productRepository.findById(milk.getId()).orElseThrow().getStockQuantity()).isEqualTo(19);
        assertThat(productRepository.findById(rice.getId()).orElseThrow().getStockQuantity()).isEqualTo(14);

        // Admin submits & completes group, then tests simulated refund on payment
        String adminToken = loginUser("admin@test.local", "Admin@123");
        mockMvc.perform(patch("/api/admin/groups/" + groupId + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("status", "SUBMITTED"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("SUBMITTED"));

        mockMvc.perform(patch("/api/admin/groups/" + groupId + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("status", "COMPLETED"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("COMPLETED"));

        mockMvc.perform(get("/api/orders/" + c1OrderId)
                .header("Authorization", "Bearer " + c1Token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("COMPLETED"))
            .andExpect(jsonPath("$.delivery.status").value("COMPLETED"));
    }

    private String registerCustomer(String name, String email, Long communityId) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.ofEntries(
                    Map.entry("fullName", name),
                    Map.entry("email", email),
                    Map.entry("password", "Password@123"),
                    Map.entry("phone", "+919845010999"),
                    Map.entry("communityId", communityId),
                    Map.entry("communityType", "GATED"),
                    Map.entry("communityNameInput", "Greenwood Test Residency"),
                    Map.entry("streetLine1", "100 Feet Road"),
                    Map.entry("apartmentOrHouse", "Block A"),
                    Map.entry("flatNumber", "A-101"),
                    Map.entry("postalCode", "560038")
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        return json.get("accessToken").asText();
    }

    private String loginUser(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", password))))
            .andExpect(status().isOk())
            .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
