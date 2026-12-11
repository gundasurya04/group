package com.groupcart.entity;

import com.groupcart.entity.enums.GroupMemberStatus;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "group_members", uniqueConstraints = {
    @UniqueConstraint(name = "uk_group_members_group_user", columnNames = {"group_order_id", "user_id"})
})
public class GroupMember {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "group_order_id", nullable = false)
    private GroupOrder groupOrder;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "address_id")
    private Address address;

    @Column(name = "cart_subtotal_snapshot", nullable = false, precision = 10, scale = 2)
    private BigDecimal cartSubtotalSnapshot = BigDecimal.ZERO;

    @Column(name = "delivery_fee_share", nullable = false, precision = 10, scale = 2)
    private BigDecimal deliveryFeeShare = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private GroupMemberStatus status = GroupMemberStatus.JOINED;

    @Column(name = "joined_at", nullable = false, updatable = false)
    private LocalDateTime joinedAt;

    @PrePersist
    protected void onCreate() {
        if (joinedAt == null) joinedAt = LocalDateTime.now();
        if (cartSubtotalSnapshot == null) cartSubtotalSnapshot = BigDecimal.ZERO;
        if (deliveryFeeShare == null) deliveryFeeShare = BigDecimal.ZERO;
        if (status == null) status = GroupMemberStatus.JOINED;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public GroupOrder getGroupOrder() { return groupOrder; }
    public void setGroupOrder(GroupOrder groupOrder) { this.groupOrder = groupOrder; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public Address getAddress() { return address; }
    public void setAddress(Address address) { this.address = address; }
    public BigDecimal getCartSubtotalSnapshot() { return cartSubtotalSnapshot; }
    public void setCartSubtotalSnapshot(BigDecimal cartSubtotalSnapshot) { this.cartSubtotalSnapshot = cartSubtotalSnapshot; }
    public BigDecimal getDeliveryFeeShare() { return deliveryFeeShare; }
    public void setDeliveryFeeShare(BigDecimal deliveryFeeShare) { this.deliveryFeeShare = deliveryFeeShare; }
    public GroupMemberStatus getStatus() { return status; }
    public void setStatus(GroupMemberStatus status) { this.status = status; }
    public LocalDateTime getJoinedAt() { return joinedAt; }
    public void setJoinedAt(LocalDateTime joinedAt) { this.joinedAt = joinedAt; }
}
