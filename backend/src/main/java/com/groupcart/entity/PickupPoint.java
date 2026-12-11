package com.groupcart.entity;

import com.groupcart.entity.enums.PickupHubCategory;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "pickup_points")
public class PickupPoint {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "community_id", nullable = false)
    private Community community;

    @Enumerated(EnumType.STRING)
    @Column(name = "hub_category", nullable = false, length = 40)
    private PickupHubCategory hubCategory = PickupHubCategory.CLUBHOUSE;

    @Column(nullable = false, length = 140)
    private String name;

    @Column(nullable = false, length = 180)
    private String landmark;

    @Column(name = "address_text", nullable = false, length = 255)
    private String addressText;

    @Column(nullable = false, length = 300)
    private String instructions;

    @Column(name = "max_daily_capacity", nullable = false)
    private Integer maxDailyCapacity = 40;

    @Column(nullable = false)
    private Boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (maxDailyCapacity == null) maxDailyCapacity = 40;
        if (active == null) active = true;
        if (hubCategory == null) hubCategory = PickupHubCategory.CLUBHOUSE;
    }

    public PickupHubCategory getHubCategory() { return hubCategory; }
    public void setHubCategory(PickupHubCategory hubCategory) { this.hubCategory = hubCategory; }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Community getCommunity() { return community; }
    public void setCommunity(Community community) { this.community = community; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getLandmark() { return landmark; }
    public void setLandmark(String landmark) { this.landmark = landmark; }
    public String getAddressText() { return addressText; }
    public void setAddressText(String addressText) { this.addressText = addressText; }
    public String getInstructions() { return instructions; }
    public void setInstructions(String instructions) { this.instructions = instructions; }
    public Integer getMaxDailyCapacity() { return maxDailyCapacity; }
    public void setMaxDailyCapacity(Integer maxDailyCapacity) { this.maxDailyCapacity = maxDailyCapacity; }
    public Boolean getActive() { return active; }
    public void setActive(Boolean active) { this.active = active; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
