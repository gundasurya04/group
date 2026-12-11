package com.groupcart.repository;

import com.groupcart.entity.Store;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface StoreRepository extends JpaRepository<Store, Long> {
    @Query("SELECT s FROM Store s JOIN FETCH s.community WHERE s.active = true ORDER BY s.name ASC")
    List<Store> findAllActiveWithCommunity();

    @Query("SELECT s FROM Store s JOIN FETCH s.community ORDER BY s.name ASC")
    List<Store> findAllWithCommunity();

    Optional<Store> findByCode(String code);
    boolean existsByCode(String code);
}
