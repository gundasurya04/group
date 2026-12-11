package com.groupcart.controller;

import com.groupcart.dto.request.RetryPaymentRequest;
import com.groupcart.dto.response.PaymentResponse;
import com.groupcart.entity.User;
import com.groupcart.service.CurrentUserService;
import com.groupcart.service.PaymentService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final PaymentService paymentService;
    private final CurrentUserService currentUserService;

    public PaymentController(PaymentService paymentService, CurrentUserService currentUserService) {
        this.paymentService = paymentService;
        this.currentUserService = currentUserService;
    }

    @GetMapping("/my")
    public List<PaymentResponse> myPayments() {
        User user = currentUserService.requireCurrentUser();
        return paymentService.getMyPayments(user);
    }

    @PostMapping("/orders/{orderId}/retry")
    public PaymentResponse retryPayment(
        @PathVariable Long orderId,
        @Valid @RequestBody RetryPaymentRequest request
    ) {
        User user = currentUserService.requireCurrentUser();
        return paymentService.retrySimulatedPayment(user, orderId, request);
    }
}
