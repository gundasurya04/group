package com.groupcart.controller;

import com.groupcart.dto.request.CreateAddressRequest;
import com.groupcart.dto.response.AddressResponse;
import com.groupcart.entity.User;
import com.groupcart.service.AddressService;
import com.groupcart.service.CurrentUserService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/addresses")
public class AddressController {

    private final AddressService addressService;
    private final CurrentUserService currentUserService;

    public AddressController(AddressService addressService, CurrentUserService currentUserService) {
        this.addressService = addressService;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    public List<AddressResponse> listMyAddresses() {
        User user = currentUserService.requireCurrentUser();
        return addressService.getMyAddresses(user);
    }

    @PostMapping
    public ResponseEntity<AddressResponse> createAddress(@Valid @RequestBody CreateAddressRequest request) {
        User user = currentUserService.requireCurrentUser();
        return ResponseEntity.status(HttpStatus.CREATED).body(addressService.createAddress(user, request));
    }

    @PatchMapping("/{id}/default")
    public AddressResponse setDefault(@PathVariable Long id) {
        User user = currentUserService.requireCurrentUser();
        return addressService.setDefaultAddress(user, id);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteAddress(@PathVariable Long id) {
        User user = currentUserService.requireCurrentUser();
        addressService.deleteAddress(user, id);
        return ResponseEntity.noContent().build();
    }
}
