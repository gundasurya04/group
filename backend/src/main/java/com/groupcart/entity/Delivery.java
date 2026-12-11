package com.groupcart.entity;

import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.DeliveryStatus;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "deliveries")
public class Delivery {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false, unique = true)
    private Order order;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "group_order_id", nullable = false)
    private GroupOrder groupOrder;

    @Enumerated(EnumType.STRING)
    @Column(name = "delivery_method", nullable = false, length = 30)
    private DeliveryMethod deliveryMethod;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pickup_point_id")
    private PickupPoint pickupPoint;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "address_id")
    private Address address;

    @Column(name = "tracking_code", nullable = false, unique = true, length = 48)
    private String trackingCode;

    @Column(name = "courier_name", nullable = false, length = 120)
    private String courierName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private DeliveryStatus status = DeliveryStatus.SCHEDULED;

    @Column(name = "estimated_window", nullable = false, length = 100)
    private String estimatedWindow;

    @Column(nullable = false)
    private Boolean simulated = true;

    @Column(name = "simulation_note", nullable = false, length = 255)
    private String simulationNote;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    @PreUpdate
    protected void onSave() {
        updatedAt = LocalDateTime.now();
        if (simulated == null) simulated = true;
        if (status == null) status = DeliveryStatus.SCHEDULED;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Order getOrder() { return order; }
    public void setOrder(Order order) { this.order = order; }
    public GroupOrder getGroupOrder() { return groupOrder; }
    public void setGroupOrder(GroupOrder groupOrder) { this.groupOrder = groupOrder; }
    public DeliveryMethod getDeliveryMethod() { return deliveryMethod; }
    public void setDeliveryMethod(DeliveryMethod deliveryMethod) { this.deliveryMethod = deliveryMethod; }
    public PickupPoint getPickupPoint() { return pickupPoint; }
    public void setPickupPoint(PickupPoint pickupPoint) { this.pickupPoint = pickupPoint; }
    public Address getAddress() { return address; }
    public void setAddress(Address address) { this.address = address; }
    public String getTrackingCode() { return trackingCode; }
    public void setTrackingCode(String trackingCode) { this.trackingCode = trackingCode; }
    public String getCourierName() { return courierName; }
    public void setCourierName(String courierName) { this.courierName = courierName; }
    public DeliveryStatus getStatus() { return status; }
    public void setStatus(DeliveryStatus status) { this.status = status; }
    public String getEstimatedWindow() { return estimatedWindow; }
    public void setEstimatedWindow(String estimatedWindow) { this.estimatedWindow = estimatedWindow; }
    public Boolean getSimulated() { return simulated; }
    public void setSimulated(Boolean simulated) { this.simulated = simulated; }
    public String getSimulationNote() { return simulationNote; }
    public void setSimulationNote(String simulationNote) { this.simulationNote = simulationNote; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
