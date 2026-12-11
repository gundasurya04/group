package com.groupcart.repository;

import com.groupcart.entity.Delivery;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DeliveryRepository extends JpaRepository<Delivery, Long> {
    @Query("""
        SELECT d FROM Delivery d
        JOIN FETCH d.order o
        JOIN FETCH d.groupOrder g
        LEFT JOIN FETCH d.pickupPoint
        LEFT JOIN FETCH d.address
        WHERE o.id = :orderId
        """)
    Optional<Delivery> findByOrderIdWithDetails(@Param("orderId") Long orderId);

    @Query("""
        SELECT d FROM Delivery d
        JOIN FETCH d.order o
        JOIN FETCH d.groupOrder g
        LEFT JOIN FETCH d.pickupPoint
        LEFT JOIN FETCH d.address
        WHERE o.user.id = :userId
        ORDER BY d.updatedAt DESC
        """)
    List<Delivery> findByUserIdWithDetails(@Param("userId") Long userId);

    List<Delivery> findByGroupOrderId(Long groupOrderId);
    boolean existsByTrackingCode(String trackingCode);
}
