package com.groupcart.repository;

import com.groupcart.entity.GroupMember;
import com.groupcart.entity.enums.GroupMemberStatus;
import com.groupcart.entity.enums.GroupOrderStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface GroupMemberRepository extends JpaRepository<GroupMember, Long> {

    @Query("""
        SELECT gm FROM GroupMember gm
        WHERE gm.groupOrder.id = :groupOrderId
          AND gm.status <> 'LEFT'
        ORDER BY gm.joinedAt ASC
        """)
    List<GroupMember> findActiveByGroupOrderId(@Param("groupOrderId") Long groupOrderId);

    Optional<GroupMember> findByGroupOrderIdAndUserId(Long groupOrderId, Long userId);

    @Query("""
        SELECT gm FROM GroupMember gm
        JOIN FETCH gm.groupOrder g
        JOIN FETCH g.community
        JOIN FETCH g.store
        LEFT JOIN FETCH g.pickupPoint
        WHERE gm.user.id = :userId
          AND gm.status = :memberStatus
          AND g.status IN :groupStatuses
        ORDER BY gm.joinedAt DESC
        """)
    List<GroupMember> findActiveMembershipsForUser(
        @Param("userId") Long userId,
        @Param("memberStatus") GroupMemberStatus memberStatus,
        @Param("groupStatuses") List<GroupOrderStatus> groupStatuses
    );

    @Query("""
        SELECT gm FROM GroupMember gm
        JOIN FETCH gm.groupOrder g
        JOIN FETCH g.store s
        JOIN FETCH g.community c
        LEFT JOIN FETCH g.pickupPoint pp
        WHERE gm.user.id = :userId
          AND gm.status <> 'LEFT'
        ORDER BY gm.joinedAt DESC
        """)
    List<GroupMember> findAllNonLeftByUserId(@Param("userId") Long userId);
}
