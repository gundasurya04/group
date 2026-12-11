package com.groupcart.service;

import com.groupcart.dto.request.AdminProductRequest;
import com.groupcart.dto.response.ProductResponse;
import com.groupcart.entity.Product;
import com.groupcart.entity.Store;
import com.groupcart.exception.ConflictException;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.ProductRepository;
import com.groupcart.repository.StoreRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final StoreRepository storeRepository;
    private final DtoMapper dtoMapper;

    public ProductService(ProductRepository productRepository, StoreRepository storeRepository, DtoMapper dtoMapper) {
        this.productRepository = productRepository;
        this.storeRepository = storeRepository;
        this.dtoMapper = dtoMapper;
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> browseProducts(Long storeId, String category, String query) {
        String cat = (category != null && !category.isBlank()) ? category.trim() : null;
        String q = (query != null && !query.isBlank()) ? query.trim() : null;
        return productRepository.searchActiveProducts(storeId, cat, q).stream()
            .map(dtoMapper::toProductResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<String> getCategories() {
        return productRepository.findDistinctActiveCategories();
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> getAllProductsAdmin() {
        return productRepository.findAllWithStore().stream()
            .map(dtoMapper::toProductResponse)
            .toList();
    }

    @Transactional
    public ProductResponse createProduct(AdminProductRequest req) {
        if (productRepository.existsBySku(req.sku().trim().toUpperCase())) {
            throw new ConflictException("Product SKU already exists: " + req.sku());
        }
        Product product = new Product();
        applyFields(product, req);
        return dtoMapper.toProductResponse(productRepository.save(product));
    }

    @Transactional
    public ProductResponse updateProduct(Long id, AdminProductRequest req) {
        Product product = productRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Product not found: " + id));
        applyFields(product, req);
        return dtoMapper.toProductResponse(productRepository.save(product));
    }

    @Transactional
    public void deactivateOrRemoveProduct(Long id) {
        Product product = productRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Product not found: " + id));
        product.setActive(false);
        productRepository.save(product);
    }

    private void applyFields(Product p, AdminProductRequest req) {
        Store store = storeRepository.findById(req.storeId())
            .orElseThrow(() -> new ResourceNotFoundException("Store not found."));
        p.setStore(store);
        p.setSku(req.sku().trim().toUpperCase());
        p.setName(req.name().trim());
        p.setCategory(req.category().trim());
        p.setDescription(req.description().trim());
        p.setUnitLabel(req.unitLabel().trim());
        p.setPrice(req.price());
        p.setMrp(req.mrp());
        p.setStockQuantity(req.stockQuantity());
        p.setImageUrl(req.imageUrl() != null && !req.imageUrl().isBlank() ? req.imageUrl().trim() : null);
        p.setBadge(req.badge() != null && !req.badge().isBlank() ? req.badge().trim() : null);
        if (req.active() != null) {
            p.setActive(req.active());
        }
    }
}
