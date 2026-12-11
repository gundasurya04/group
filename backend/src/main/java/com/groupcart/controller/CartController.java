package com.groupcart.controller;

import com.groupcart.dto.request.AddCartItemRequest;
import com.groupcart.dto.request.UpdateCartItemRequest;
import com.groupcart.dto.response.CartResponse;
import com.groupcart.entity.User;
import com.groupcart.service.CartService;
import com.groupcart.service.CurrentUserService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final CartService cartService;
    private final CurrentUserService currentUserService;

    public CartController(CartService cartService, CurrentUserService currentUserService) {
        this.cartService = cartService;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    public CartResponse getCart() {
        User user = currentUserService.requireCurrentUser();
        return cartService.getMyCart(user);
    }

    @PostMapping("/items")
    public CartResponse addItem(@Valid @RequestBody AddCartItemRequest request) {
        User user = currentUserService.requireCurrentUser();
        return cartService.addItem(user, request);
    }

    @PatchMapping("/items/{itemId}")
    public CartResponse updateItemQuantity(
        @PathVariable Long itemId,
        @Valid @RequestBody UpdateCartItemRequest request
    ) {
        User user = currentUserService.requireCurrentUser();
        return cartService.updateItemQuantity(user, itemId, request);
    }

    @DeleteMapping("/items/{itemId}")
    public CartResponse removeItem(@PathVariable Long itemId) {
        User user = currentUserService.requireCurrentUser();
        return cartService.removeItem(user, itemId);
    }

    @DeleteMapping
    public CartResponse clearCart() {
        User user = currentUserService.requireCurrentUser();
        return cartService.clearCart(user);
    }
}
