package com.groupcart.repository;

import com.groupcart.entity.Product;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProductRepository extends JpaRepository<Product, Long> {
    @Query("""
        SELECT p FROM Product p JOIN FETCH p.store s
        WHERE p.active = true AND s.active = true
          AND (:storeId IS NULL OR s.id = :storeId)
          AND (:category IS NULL OR LOWER(p.category) = LOWER(:category))
          AND (:query IS NULL OR LOWER(p.name) LIKE LOWER(CONCAT('%', :query, '%'))
               OR LOWER(p.description) LIKE LOWER(CONCAT('%', :query, '%')))
        ORDER BY p.category ASC, p.name ASC
        """)
    List<Product> searchActiveProducts(
        @Param("storeId") Long storeId,
        @Param("category") String category,
        @Param("query") String query
    );

    @Query("SELECT DISTINCT p.category FROM Product p WHERE p.active = true ORDER BY p.category ASC")
    List<String> findDistinctActiveCategories();

    @Query("SELECT p FROM Product p JOIN FETCH p.store ORDER BY p.store.id ASC, p.name ASC")
    List<Product> findAllWithStore();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Product p WHERE p.id = :id")
    Optional<Product> findByIdForUpdate(@Param("id") Long id);

    boolean existsBySku(String sku);
}
