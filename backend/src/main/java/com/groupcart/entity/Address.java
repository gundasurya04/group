package com.groupcart.entity;

import com.groupcart.entity.enums.CommunityType;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "addresses")
public class Address {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "community_id", nullable = false)
    private Community community;

    @Enumerated(EnumType.STRING)
    @Column(name = "community_type", nullable = false, length = 20)
    private CommunityType communityType = CommunityType.GATED;

    @Column(nullable = false, length = 60)
    private String label;

    @Column(name = "community_name_input", length = 140)
    private String communityNameInput;

    @Column(name = "street_line1", nullable = false, length = 200)
    private String streetLine1;

    @Column(name = "street_line2", length = 200)
    private String streetLine2;

    @Column(name = "apartment_or_house", nullable = false, length = 80)
    private String apartmentOrHouse;

    @Column(name = "flat_number", length = 60)
    private String flatNumber;

    @Column(length = 140)
    private String locality;

    @Column(length = 160)
    private String landmark;

    @Column(name = "postal_code", nullable = false, length = 20)
    private String postalCode;

    @Column(precision = 9, scale = 6)
    private BigDecimal latitude;

    @Column(precision = 9, scale = 6)
    private BigDecimal longitude;

    @Column(name = "is_default", nullable = false)
    private Boolean isDefault = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (isDefault == null) isDefault = false;
        if (communityType == null) communityType = CommunityType.GATED;
    }

    public CommunityType getCommunityType() { return communityType; }
    public void setCommunityType(CommunityType communityType) { this.communityType = communityType; }
    public String getCommunityNameInput() { return communityNameInput; }
    public void setCommunityNameInput(String communityNameInput) { this.communityNameInput = communityNameInput; }
    public String getFlatNumber() { return flatNumber; }
    public void setFlatNumber(String flatNumber) { this.flatNumber = flatNumber; }
    public String getLocality() { return locality; }
    public void setLocality(String locality) { this.locality = locality; }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public Community getCommunity() { return community; }
    public void setCommunity(Community community) { this.community = community; }
    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public String getStreetLine1() { return streetLine1; }
    public void setStreetLine1(String streetLine1) { this.streetLine1 = streetLine1; }
    public String getStreetLine2() { return streetLine2; }
    public void setStreetLine2(String streetLine2) { this.streetLine2 = streetLine2; }
    public String getApartmentOrHouse() { return apartmentOrHouse; }
    public void setApartmentOrHouse(String apartmentOrHouse) { this.apartmentOrHouse = apartmentOrHouse; }
    public String getLandmark() { return landmark; }
    public void setLandmark(String landmark) { this.landmark = landmark; }
    public String getPostalCode() { return postalCode; }
    public void setPostalCode(String postalCode) { this.postalCode = postalCode; }
    public BigDecimal getLatitude() { return latitude; }
    public void setLatitude(BigDecimal latitude) { this.latitude = latitude; }
    public BigDecimal getLongitude() { return longitude; }
    public void setLongitude(BigDecimal longitude) { this.longitude = longitude; }
    public Boolean getIsDefault() { return isDefault; }
    public void setIsDefault(Boolean isDefault) { this.isDefault = isDefault; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
