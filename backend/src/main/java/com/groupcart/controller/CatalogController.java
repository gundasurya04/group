package com.groupcart.controller;

import com.groupcart.dto.response.ProductResponse;
import com.groupcart.dto.response.StoreResponse;
import com.groupcart.service.ProductService;
import com.groupcart.service.StoreService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class CatalogController {

    private final StoreService storeService;
    private final ProductService productService;

    public CatalogController(StoreService storeService, ProductService productService) {
        this.storeService = storeService;
        this.productService = productService;
    }

    @GetMapping("/stores")
    public List<StoreResponse> listActiveStores() {
        return storeService.getActiveStores();
    }

    @GetMapping("/products")
    public List<ProductResponse> browseProducts(
        @RequestParam(required = false) Long storeId,
        @RequestParam(required = false) String category,
        @RequestParam(required = false) String q
    ) {
        return productService.browseProducts(storeId, category, q);
    }

    @GetMapping("/products/categories")
    public List<String> listCategories() {
        return productService.getCategories();
    }
}
