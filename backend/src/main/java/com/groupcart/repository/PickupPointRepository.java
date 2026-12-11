package com.groupcart.repository;

import com.groupcart.entity.PickupPoint;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PickupPointRepository extends JpaRepository<PickupPoint, Long> {
    @Query("SELECT p FROM PickupPoint p JOIN FETCH p.community WHERE p.active = true ORDER BY p.community.name ASC, p.name ASC")
    List<PickupPoint> findAllActiveWithCommunity();

    @Query("SELECT p FROM PickupPoint p JOIN FETCH p.community WHERE p.community.id = :communityId AND p.active = true ORDER BY p.name ASC")
    List<PickupPoint> findActiveByCommunityId(@Param("communityId") Long communityId);

    @Query("SELECT p FROM PickupPoint p JOIN FETCH p.community ORDER BY p.community.name ASC, p.name ASC")
    List<PickupPoint> findAllWithCommunity();
}
