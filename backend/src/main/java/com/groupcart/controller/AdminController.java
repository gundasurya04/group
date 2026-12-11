package com.groupcart.controller;

import com.groupcart.dto.request.*;
import com.groupcart.dto.response.*;
import com.groupcart.entity.User;
import com.groupcart.service.*;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final AdminService adminService;
    private final CommunityService communityService;
    private final StoreService storeService;
    private final PickupPointService pickupPointService;
    private final ProductService productService;
    private final OrderService orderService;
    private final CurrentUserService currentUserService;

    public AdminController(
        AdminService adminService,
        CommunityService communityService,
        StoreService storeService,
        PickupPointService pickupPointService,
        ProductService productService,
        OrderService orderService,
        CurrentUserService currentUserService
    ) {
        this.adminService = adminService;
        this.communityService = communityService;
        this.storeService = storeService;
        this.pickupPointService = pickupPointService;
        this.productService = productService;
        this.orderService = orderService;
        this.currentUserService = currentUserService;
    }

    @GetMapping("/overview")
    public AdminOverviewResponse overview() {
        return adminService.getOverview();
    }

    @GetMapping("/users")
    public List<UserResponse> users() {
        return adminService.getAllUsers();
    }

    @PatchMapping("/users/{id}/status")
    public UserResponse toggleUserStatus(@PathVariable Long id, @RequestBody Map<String, Boolean> body) {
        boolean enabled = Boolean.TRUE.equals(body.get("enabled"));
        return adminService.updateUserEnabled(id, enabled);
    }

    @GetMapping("/communities")
    public List<CommunityResponse> communities() {
        return communityService.getAllCommunities();
    }

    @PostMapping("/communities")
    public ResponseEntity<CommunityResponse> createCommunity(@Valid @RequestBody AdminCommunityRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(communityService.createCommunity(request));
    }

    @PutMapping("/communities/{id}")
    public CommunityResponse updateCommunity(
        @PathVariable Long id,
        @Valid @RequestBody AdminCommunityRequest request
    ) {
        return communityService.updateCommunity(id, request);
    }

    @GetMapping("/stores")
    public List<StoreResponse> stores() {
        return storeService.getAllStores();
    }

    @PostMapping("/stores")
    public ResponseEntity<StoreResponse> createStore(@Valid @RequestBody AdminStoreRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(storeService.createStore(request));
    }

    @PutMapping("/stores/{id}")
    public StoreResponse updateStore(
        @PathVariable Long id,
        @Valid @RequestBody AdminStoreRequest request
    ) {
        return storeService.updateStore(id, request);
    }

    @GetMapping("/pickup-points")
    public List<PickupPointResponse> pickupPoints() {
        return pickupPointService.getAllPickupPoints();
    }

    @PostMapping("/pickup-points")
    public ResponseEntity<PickupPointResponse> createPickupPoint(
        @Valid @RequestBody AdminPickupPointRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(pickupPointService.createPickupPoint(request));
    }

    @PutMapping("/pickup-points/{id}")
    public PickupPointResponse updatePickupPoint(
        @PathVariable Long id,
        @Valid @RequestBody AdminPickupPointRequest request
    ) {
        return pickupPointService.updatePickupPoint(id, request);
    }

    @GetMapping("/products")
    public List<ProductResponse> products() {
        return productService.getAllProductsAdmin();
    }

    @PostMapping("/products")
    public ResponseEntity<ProductResponse> createProduct(@Valid @RequestBody AdminProductRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productService.createProduct(request));
    }

    @PutMapping("/products/{id}")
    public ProductResponse updateProduct(
        @PathVariable Long id,
        @Valid @RequestBody AdminProductRequest request
    ) {
        return productService.updateProduct(id, request);
    }

    @DeleteMapping("/products/{id}")
    public ResponseEntity<Void> deleteProduct(@PathVariable Long id) {
        productService.deactivateOrRemoveProduct(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/groups")
    public List<GroupOrderResponse> groups() {
        User admin = currentUserService.requireCurrentUser();
        return adminService.getAllGroupOrders(admin.getId());
    }

    @PatchMapping("/groups/{id}/status")
    public GroupOrderResponse updateGroupStatus(
        @PathVariable Long id,
        @Valid @RequestBody AdminGroupStatusRequest request
    ) {
        User admin = currentUserService.requireCurrentUser();
        return adminService.updateGroupOrderStatus(id, request, admin.getId());
    }

    @PatchMapping("/groups/{id}/allocation")
    public GroupOrderResponse updateGroupAllocation(
        @PathVariable Long id,
        @Valid @RequestBody AdminGroupAllocationRequest request
    ) {
        User admin = currentUserService.requireCurrentUser();
        return adminService.updateGroupAllocation(id, request, admin.getId());
    }

    @GetMapping("/orders")
    public List<OrderResponse> orders() {
        return orderService.getAllOrdersAdmin();
    }

    @PatchMapping("/orders/{id}/status")
    public OrderResponse updateOrderStatus(
        @PathVariable Long id,
        @Valid @RequestBody AdminOrderStatusRequest request
    ) {
        return adminService.updateOrderAndDeliveryStatus(id, request);
    }

    @GetMapping("/payments")
    public List<PaymentAdminResponse> payments() {
        return adminService.getAllPayments();
    }

    @PostMapping("/payments/{id}/refund")
    public PaymentAdminResponse refundPayment(
        @PathVariable Long id,
        @RequestBody(required = false) AdminRefundRequest request
    ) {
        return adminService.refundPayment(id, request != null ? request.reason() : null);
    }
}
