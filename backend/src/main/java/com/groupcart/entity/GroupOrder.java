package com.groupcart.entity;

import com.groupcart.entity.enums.DeliveryAllocationMethod;
import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.GroupOrderStatus;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "group_orders")
public class GroupOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "group_code", nullable = false, unique = true, length = 32)
    private String groupCode;

    @Column(nullable = false, length = 160)
    private String title;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "community_id", nullable = false)
    private Community community;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "store_id", nullable = false)
    private Store store;

    @Enumerated(EnumType.STRING)
    @Column(name = "delivery_method", nullable = false, length = 30)
    private DeliveryMethod deliveryMethod;

    @Enumerated(EnumType.STRING)
    @Column(name = "allocation_method", nullable = false, length = 30)
    private DeliveryAllocationMethod allocationMethod = DeliveryAllocationMethod.EQUAL;

    @Column(name = "admin_configured_share", precision = 10, scale = 2)
    private BigDecimal adminConfiguredShare;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pickup_point_id")
    private PickupPoint pickupPoint;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "creator_id", nullable = false)
    private User creator;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private GroupOrderStatus status = GroupOrderStatus.OPEN;

    @Column(name = "min_order_value", nullable = false, precision = 10, scale = 2)
    private BigDecimal minOrderValue;

    @Column(name = "base_delivery_fee", nullable = false, precision = 10, scale = 2)
    private BigDecimal baseDeliveryFee;

    @Column(name = "current_subtotal", nullable = false, precision = 10, scale = 2)
    private BigDecimal currentSubtotal = BigDecimal.ZERO;

    @Column(name = "member_count", nullable = false)
    private Integer memberCount = 0;

    @Column(name = "max_members", nullable = false)
    private Integer maxMembers;

    @Column(name = "closing_time", nullable = false)
    private LocalDateTime closingTime;

    @Version
    @Column(nullable = false)
    private Long version = 0L;

    @OneToMany(mappedBy = "groupOrder", cascade = CascadeType.ALL)
    private List<GroupMember> members = new ArrayList<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
        if (status == null) status = GroupOrderStatus.OPEN;
        if (allocationMethod == null) allocationMethod = DeliveryAllocationMethod.EQUAL;
        if (currentSubtotal == null) currentSubtotal = BigDecimal.ZERO;
        if (memberCount == null) memberCount = 0;
        if (version == null) version = 0L;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getGroupCode() { return groupCode; }
    public void setGroupCode(String groupCode) { this.groupCode = groupCode; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public Community getCommunity() { return community; }
    public void setCommunity(Community community) { this.community = community; }
    public Store getStore() { return store; }
    public void setStore(Store store) { this.store = store; }
    public DeliveryMethod getDeliveryMethod() { return deliveryMethod; }
    public void setDeliveryMethod(DeliveryMethod deliveryMethod) { this.deliveryMethod = deliveryMethod; }
    public DeliveryAllocationMethod getAllocationMethod() { return allocationMethod; }
    public void setAllocationMethod(DeliveryAllocationMethod allocationMethod) { this.allocationMethod = allocationMethod; }
    public BigDecimal getAdminConfiguredShare() { return adminConfiguredShare; }
    public void setAdminConfiguredShare(BigDecimal adminConfiguredShare) { this.adminConfiguredShare = adminConfiguredShare; }
    public PickupPoint getPickupPoint() { return pickupPoint; }
    public void setPickupPoint(PickupPoint pickupPoint) { this.pickupPoint = pickupPoint; }
    public User getCreator() { return creator; }
    public void setCreator(User creator) { this.creator = creator; }
    public GroupOrderStatus getStatus() { return status; }
    public void setStatus(GroupOrderStatus status) { this.status = status; }
    public BigDecimal getMinOrderValue() { return minOrderValue; }
    public void setMinOrderValue(BigDecimal minOrderValue) { this.minOrderValue = minOrderValue; }
    public BigDecimal getBaseDeliveryFee() { return baseDeliveryFee; }
    public void setBaseDeliveryFee(BigDecimal baseDeliveryFee) { this.baseDeliveryFee = baseDeliveryFee; }
    public BigDecimal getCurrentSubtotal() { return currentSubtotal; }
    public void setCurrentSubtotal(BigDecimal currentSubtotal) { this.currentSubtotal = currentSubtotal; }
    public Integer getMemberCount() { return memberCount; }
    public void setMemberCount(Integer memberCount) { this.memberCount = memberCount; }
    public Integer getMaxMembers() { return maxMembers; }
    public void setMaxMembers(Integer maxMembers) { this.maxMembers = maxMembers; }
    public LocalDateTime getClosingTime() { return closingTime; }
    public void setClosingTime(LocalDateTime closingTime) { this.closingTime = closingTime; }
    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }
    public List<GroupMember> getMembers() { return members; }
    public void setMembers(List<GroupMember> members) { this.members = members; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
