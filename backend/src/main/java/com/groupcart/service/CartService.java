package com.groupcart.service;

import com.groupcart.dto.request.AddCartItemRequest;
import com.groupcart.dto.request.UpdateCartItemRequest;
import com.groupcart.dto.response.CartResponse;
import com.groupcart.entity.Cart;
import com.groupcart.entity.CartItem;
import com.groupcart.entity.Product;
import com.groupcart.entity.User;
import com.groupcart.exception.BadRequestException;
import com.groupcart.exception.ConflictException;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.CartItemRepository;
import com.groupcart.repository.CartRepository;
import com.groupcart.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CartService {

    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;
    private final GroupPricingService groupPricingService;
    private final DtoMapper dtoMapper;

    public CartService(
        CartRepository cartRepository,
        CartItemRepository cartItemRepository,
        ProductRepository productRepository,
        GroupPricingService groupPricingService,
        DtoMapper dtoMapper
    ) {
        this.cartRepository = cartRepository;
        this.cartItemRepository = cartItemRepository;
        this.productRepository = productRepository;
        this.groupPricingService = groupPricingService;
        this.dtoMapper = dtoMapper;
    }

    @Transactional
    public CartResponse getMyCart(User user) {
        Cart cart = getOrCreateCart(user);
        return dtoMapper.toCartResponse(cart);
    }

    @Transactional
    public CartResponse addItem(User user, AddCartItemRequest req) {
        Product product = productRepository.findById(req.productId())
            .orElseThrow(() -> new ResourceNotFoundException("Product not found."));

        if (!Boolean.TRUE.equals(product.getActive()) || !Boolean.TRUE.equals(product.getStore().getActive())) {
            throw new BadRequestException("This product is currently unavailable.");
        }
        if (product.getStockQuantity() < req.quantity()) {
            throw new BadRequestException("Only " + product.getStockQuantity() + " units available in stock.");
        }

        Cart cart = getOrCreateCart(user);
        if (cart.getStore() != null && !cart.getItems().isEmpty()
            && !cart.getStore().getId().equals(product.getStore().getId())) {
            if (Boolean.TRUE.equals(req.replaceStoreIfDifferent())) {
                cart.getItems().clear();
                cartRepository.flush();
                cart.setStore(product.getStore());
            } else {
                throw new ConflictException(
                    "Your cart currently has items from " + cart.getStore().getName()
                        + ". Clear your cart or confirm switching stores to add from " + product.getStore().getName() + "."
                );
            }
        }

        cart.setStore(product.getStore());
        CartItem item = cart.getItems().stream()
            .filter(ci -> ci.getProduct().getId().equals(product.getId()))
            .findFirst()
            .orElse(null);

        if (item == null) {
            item = new CartItem();
            item.setCart(cart);
            item.setProduct(product);
            item.setQuantity(req.quantity());
            item.setUnitPriceSnapshot(product.getPrice());
            cart.getItems().add(item);
        } else {
            int newQty = item.getQuantity() + req.quantity();
            if (newQty > 99) {
                throw new BadRequestException("Maximum quantity per item is 99.");
            }
            if (product.getStockQuantity() < newQty) {
                throw new BadRequestException("Only " + product.getStockQuantity() + " units available in stock.");
            }
            item.setQuantity(newQty);
            item.setUnitPriceSnapshot(product.getPrice());
        }

        cart = cartRepository.save(cart);
        groupPricingService.syncUserCartToActiveGroups(user, cart);
        return dtoMapper.toCartResponse(cart);
    }

    @Transactional
    public CartResponse updateItemQuantity(User user, Long itemId, UpdateCartItemRequest req) {
        Cart cart = getOrCreateCart(user);
        CartItem item = cart.getItems().stream()
            .filter(ci -> ci.getId().equals(itemId))
            .findFirst()
            .orElseThrow(() -> new ResourceNotFoundException("Cart item not found."));

        if (req.quantity() == 0) {
            cart.getItems().remove(item);
            cartItemRepository.delete(item);
            if (cart.getItems().isEmpty()) {
                cart.setStore(null);
            }
        } else {
            Product product = item.getProduct();
            if (product.getStockQuantity() < req.quantity()) {
                throw new BadRequestException("Only " + product.getStockQuantity() + " units available in stock.");
            }
            item.setQuantity(req.quantity());
            item.setUnitPriceSnapshot(product.getPrice());
        }

        cart = cartRepository.save(cart);
        groupPricingService.syncUserCartToActiveGroups(user, cart);
        return dtoMapper.toCartResponse(cart);
    }

    @Transactional
    public CartResponse removeItem(User user, Long itemId) {
        Cart cart = getOrCreateCart(user);
        CartItem item = cart.getItems().stream()
            .filter(ci -> ci.getId().equals(itemId))
            .findFirst()
            .orElseThrow(() -> new ResourceNotFoundException("Cart item not found."));

        cart.getItems().remove(item);
        cartItemRepository.delete(item);
        if (cart.getItems().isEmpty()) {
            cart.setStore(null);
        }

        cart = cartRepository.save(cart);
        groupPricingService.syncUserCartToActiveGroups(user, cart);
        return dtoMapper.toCartResponse(cart);
    }

    @Transactional
    public CartResponse clearCart(User user) {
        Cart cart = getOrCreateCart(user);
        cart.getItems().clear();
        cart.setStore(null);
        cart = cartRepository.save(cart);
        groupPricingService.syncUserCartToActiveGroups(user, cart);
        return dtoMapper.toCartResponse(cart);
    }

    private Cart getOrCreateCart(User user) {
        return cartRepository.findByUserIdWithItems(user.getId())
            .orElseGet(() -> {
                Cart created = new Cart();
                created.setUser(user);
                return cartRepository.save(created);
            });
    }
}
