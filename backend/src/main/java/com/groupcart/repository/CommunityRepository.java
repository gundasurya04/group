package com.groupcart.repository;

import com.groupcart.entity.Community;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CommunityRepository extends JpaRepository<Community, Long> {
    List<Community> findByActiveTrueOrderByNameAsc();
    Optional<Community> findByCode(String code);
    boolean existsByCode(String code);
}
