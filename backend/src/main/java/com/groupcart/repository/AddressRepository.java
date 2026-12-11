package com.groupcart.repository;

import com.groupcart.entity.Address;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AddressRepository extends JpaRepository<Address, Long> {
    @Query("SELECT a FROM Address a JOIN FETCH a.community WHERE a.user.id = :userId ORDER BY a.isDefault DESC, a.createdAt DESC")
    List<Address> findByUserIdWithCommunity(@Param("userId") Long userId);

    @Query("SELECT a FROM Address a JOIN FETCH a.community WHERE a.id = :id AND a.user.id = :userId")
    Optional<Address> findByIdAndUserIdWithCommunity(@Param("id") Long id, @Param("userId") Long userId);

    Optional<Address> findFirstByUserIdAndIsDefaultTrue(Long userId);
}
