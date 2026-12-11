package com.groupcart.repository;

import com.groupcart.entity.Order;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OrderRepository extends JpaRepository<Order, Long> {

    @Query("""
        SELECT DISTINCT o FROM Order o
        JOIN FETCH o.store
        JOIN FETCH o.groupOrder g
        JOIN FETCH g.community
        LEFT JOIN FETCH o.pickupPoint
        LEFT JOIN FETCH o.address
        LEFT JOIN FETCH o.items i
        LEFT JOIN FETCH i.product
        WHERE o.user.id = :userId
        ORDER BY o.placedAt DESC
        """)
    List<Order> findByUserIdWithDetails(@Param("userId") Long userId);

    @Query("""
        SELECT DISTINCT o FROM Order o
        JOIN FETCH o.user
        JOIN FETCH o.store
        JOIN FETCH o.groupOrder g
        JOIN FETCH g.community
        LEFT JOIN FETCH o.pickupPoint
        LEFT JOIN FETCH o.address
        LEFT JOIN FETCH o.items i
        LEFT JOIN FETCH i.product
        WHERE o.id = :id
        """)
    Optional<Order> findByIdWithDetails(@Param("id") Long id);

    @Query("""
        SELECT DISTINCT o FROM Order o
        JOIN FETCH o.user
        JOIN FETCH o.store
        JOIN FETCH o.groupOrder g
        JOIN FETCH g.community
        LEFT JOIN FETCH o.pickupPoint
        LEFT JOIN FETCH o.address
        ORDER BY o.placedAt DESC
        """)
    List<Order> findAllWithDetails();

    List<Order> findByGroupOrderId(Long groupOrderId);

    boolean existsByOrderNumber(String orderNumber);
}
