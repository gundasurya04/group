package com.groupcart.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record AdminProductRequest(
    @NotNull(message = "Store ID is required")
    Long storeId,

    @NotBlank(message = "SKU is required")
    @Size(max = 64)
    String sku,

    @NotBlank(message = "Product name is required")
    @Size(max = 160)
    String name,

    @NotBlank(message = "Category is required")
    @Size(max = 80)
    String category,

    @NotBlank(message = "Description is required")
    @Size(max = 600)
    String description,

    @NotBlank(message = "Unit label is required")
    @Size(max = 50)
    String unitLabel,

    @NotNull @DecimalMin("0.01")
    BigDecimal price,

    @NotNull @DecimalMin("0.01")
    BigDecimal mrp,

    @NotNull @Min(0)
    Integer stockQuantity,

    @Size(max = 500)
    String imageUrl,

    @Size(max = 60)
    String badge,

    Boolean active
) {}
