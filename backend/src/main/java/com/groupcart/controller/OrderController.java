package com.groupcart.controller;

import com.groupcart.dto.request.CheckoutRequest;
import com.groupcart.dto.response.OrderResponse;
import com.groupcart.entity.User;
import com.groupcart.service.CheckoutService;
import com.groupcart.service.CurrentUserService;
import com.groupcart.service.OrderService;
import com.groupcart.service.ReceiptPdfService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class OrderController {

    private final CheckoutService checkoutService;
    private final OrderService orderService;
    private final CurrentUserService currentUserService;
    private final ReceiptPdfService receiptPdfService;

    public OrderController(
        CheckoutService checkoutService,
        OrderService orderService,
        CurrentUserService currentUserService,
        ReceiptPdfService receiptPdfService
    ) {
        this.checkoutService = checkoutService;
        this.orderService = orderService;
        this.currentUserService = currentUserService;
        this.receiptPdfService = receiptPdfService;
    }

    @PostMapping("/checkout")
    public ResponseEntity<OrderResponse> checkout(@Valid @RequestBody CheckoutRequest request) {
        User user = currentUserService.requireCurrentUser();
        return ResponseEntity.status(HttpStatus.CREATED).body(checkoutService.checkout(user, request));
    }

    @GetMapping("/orders")
    public List<OrderResponse> listMyOrders() {
        User user = currentUserService.requireCurrentUser();
        return orderService.getMyOrders(user);
    }

    @GetMapping("/orders/{id}")
    public OrderResponse getOrder(@PathVariable Long id) {
        User user = currentUserService.requireCurrentUser();
        return orderService.getOrderById(user, id);
    }

    @GetMapping("/orders/{id}/receipt.pdf")
    public ResponseEntity<byte[]> downloadReceiptPdf(@PathVariable Long id) {
        User user = currentUserService.requireCurrentUser();
        ReceiptPdfService.GeneratedReceipt generated = receiptPdfService.generatePaidReceiptPdf(user, id);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.attachment().filename(generated.filename()).build());
        headers.setCacheControl("no-store, no-cache, must-revalidate");
        return new ResponseEntity<>(generated.pdfBytes(), headers, HttpStatus.OK);
    }
}
