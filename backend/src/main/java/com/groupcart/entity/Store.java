package com.groupcart.entity;

import com.groupcart.entity.enums.DeliveryAllocationMethod;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "stores")
public class Store {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 32)
    private String code;

    @Column(nullable = false, length = 140)
    private String name;

    @Column(nullable = false, length = 500)
    private String description;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "community_id", nullable = false)
    private Community community;

    @Column(name = "address_text", nullable = false, length = 255)
    private String addressText;

    @Column(name = "minimum_order_value", nullable = false, precision = 10, scale = 2)
    private BigDecimal minimumOrderValue;

    @Column(name = "base_delivery_fee", nullable = false, precision = 10, scale = 2)
    private BigDecimal baseDeliveryFee;

    @Column(name = "doorstep_surcharge", nullable = false, precision = 10, scale = 2)
    private BigDecimal doorstepSurcharge = BigDecimal.ZERO;

    @Column(name = "tax_rate_percent", nullable = false, precision = 5, scale = 2)
    private BigDecimal taxRatePercent = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "default_allocation_method", nullable = false, length = 30)
    private DeliveryAllocationMethod defaultAllocationMethod = DeliveryAllocationMethod.EQUAL;

    @Column(name = "admin_configured_delivery_share", precision = 10, scale = 2)
    private BigDecimal adminConfiguredDeliveryShare;

    @Column(name = "max_group_members_default", nullable = false)
    private Integer maxGroupMembersDefault = 6;

    @Column(name = "opening_hours", nullable = false, length = 80)
    private String openingHours;

    @Column(nullable = false)
    private Boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (doorstepSurcharge == null) doorstepSurcharge = BigDecimal.ZERO;
        if (taxRatePercent == null) taxRatePercent = BigDecimal.ZERO;
        if (defaultAllocationMethod == null) defaultAllocationMethod = DeliveryAllocationMethod.EQUAL;
        if (maxGroupMembersDefault == null) maxGroupMembersDefault = 6;
        if (active == null) active = true;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Community getCommunity() { return community; }
    public void setCommunity(Community community) { this.community = community; }
    public String getAddressText() { return addressText; }
    public void setAddressText(String addressText) { this.addressText = addressText; }
    public BigDecimal getMinimumOrderValue() { return minimumOrderValue; }
    public void setMinimumOrderValue(BigDecimal minimumOrderValue) { this.minimumOrderValue = minimumOrderValue; }
    public BigDecimal getBaseDeliveryFee() { return baseDeliveryFee; }
    public void setBaseDeliveryFee(BigDecimal baseDeliveryFee) { this.baseDeliveryFee = baseDeliveryFee; }
    public BigDecimal getDoorstepSurcharge() { return doorstepSurcharge; }
    public void setDoorstepSurcharge(BigDecimal doorstepSurcharge) { this.doorstepSurcharge = doorstepSurcharge; }
    public BigDecimal getTaxRatePercent() { return taxRatePercent; }
    public void setTaxRatePercent(BigDecimal taxRatePercent) { this.taxRatePercent = taxRatePercent; }
    public DeliveryAllocationMethod getDefaultAllocationMethod() { return defaultAllocationMethod; }
    public void setDefaultAllocationMethod(DeliveryAllocationMethod defaultAllocationMethod) { this.defaultAllocationMethod = defaultAllocationMethod; }
    public BigDecimal getAdminConfiguredDeliveryShare() { return adminConfiguredDeliveryShare; }
    public void setAdminConfiguredDeliveryShare(BigDecimal adminConfiguredDeliveryShare) { this.adminConfiguredDeliveryShare = adminConfiguredDeliveryShare; }
    public Integer getMaxGroupMembersDefault() { return maxGroupMembersDefault; }
    public void setMaxGroupMembersDefault(Integer maxGroupMembersDefault) { this.maxGroupMembersDefault = maxGroupMembersDefault; }
    public String getOpeningHours() { return openingHours; }
    public void setOpeningHours(String openingHours) { this.openingHours = openingHours; }
    public Boolean getActive() { return active; }
    public void setActive(Boolean active) { this.active = active; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
