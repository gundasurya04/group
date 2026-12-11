package com.groupcart.repository;

import com.groupcart.entity.GroupOrder;
import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.GroupOrderStatus;
import jakarta.persistence.LockModeType;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface GroupOrderRepository extends JpaRepository<GroupOrder, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT g FROM GroupOrder g WHERE g.id = :id")
    Optional<GroupOrder> findByIdForUpdate(@Param("id") Long id);

    @Query("""
        SELECT g FROM GroupOrder g
        JOIN FETCH g.community c
        JOIN FETCH g.store s
        LEFT JOIN FETCH g.pickupPoint pp
        JOIN FETCH g.creator cr
        WHERE g.id = :id
        """)
    Optional<GroupOrder> findByIdWithDetails(@Param("id") Long id);

    @Query("""
        SELECT g FROM GroupOrder g
        JOIN FETCH g.community c
        JOIN FETCH g.store s
        LEFT JOIN FETCH g.pickupPoint pp
        JOIN FETCH g.creator cr
        WHERE s.id = :storeId
          AND g.deliveryMethod = :deliveryMethod
          AND g.status IN :activeStatuses
          AND g.memberCount < g.maxMembers
          AND g.closingTime > :now
          AND (c.id = :communityId OR c.zoneName = :zoneName)
        """)
    List<GroupOrder> findMatchCandidates(
        @Param("storeId") Long storeId,
        @Param("deliveryMethod") DeliveryMethod deliveryMethod,
        @Param("activeStatuses") List<GroupOrderStatus> activeStatuses,
        @Param("now") LocalDateTime now,
        @Param("communityId") Long communityId,
        @Param("zoneName") String zoneName
    );

    @Query("""
        SELECT g FROM GroupOrder g
        JOIN FETCH g.community c
        JOIN FETCH g.store s
        LEFT JOIN FETCH g.pickupPoint pp
        JOIN FETCH g.creator cr
        WHERE (:communityId IS NULL OR c.id = :communityId)
          AND (:storeId IS NULL OR s.id = :storeId)
          AND (:deliveryMethod IS NULL OR g.deliveryMethod = :deliveryMethod)
          AND (:activeOnly = false OR (g.status IN ('OPEN', 'PENDING_CONFIRMATION', 'FULL') AND g.closingTime > :now))
        ORDER BY g.createdAt DESC
        """)
    List<GroupOrder> searchGroups(
        @Param("communityId") Long communityId,
        @Param("storeId") Long storeId,
        @Param("deliveryMethod") DeliveryMethod deliveryMethod,
        @Param("activeOnly") boolean activeOnly,
        @Param("now") LocalDateTime now
    );

    @Query("""
        SELECT g FROM GroupOrder g
        JOIN FETCH g.community c
        JOIN FETCH g.store s
        LEFT JOIN FETCH g.pickupPoint pp
        JOIN FETCH g.creator cr
        ORDER BY g.createdAt DESC
        """)
    List<GroupOrder> findAllWithDetails();

    boolean existsByGroupCode(String groupCode);
}
