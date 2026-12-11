package com.groupcart.service;

import com.groupcart.dto.request.RetryPaymentRequest;
import com.groupcart.dto.response.PaymentResponse;
import com.groupcart.entity.Order;
import com.groupcart.entity.Payment;
import com.groupcart.entity.User;
import com.groupcart.entity.enums.NotificationType;
import com.groupcart.entity.enums.OrderStatus;
import com.groupcart.entity.enums.PaymentMethod;
import com.groupcart.entity.enums.PaymentStatus;
import com.groupcart.exception.BadRequestException;
import com.groupcart.exception.ConflictException;
import com.groupcart.exception.ForbiddenException;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.OrderRepository;
import com.groupcart.repository.PaymentRepository;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PaymentService {

    public static final String SIMULATED_NOTE =
        "SIMULATED PAYMENT GATEWAY: Processed locally in sandbox mode. No real bank or UPI debit occurred.";

    private final PaymentRepository paymentRepository;
    private final OrderRepository orderRepository;
    private final NotificationService notificationService;
    private final DtoMapper dtoMapper;

    public PaymentService(
        PaymentRepository paymentRepository,
        OrderRepository orderRepository,
        NotificationService notificationService,
        DtoMapper dtoMapper
    ) {
        this.paymentRepository = paymentRepository;
        this.orderRepository = orderRepository;
        this.notificationService = notificationService;
        this.dtoMapper = dtoMapper;
    }

    @Transactional
    public Payment createAndProcessSimulatedPayment(Order order, PaymentMethod method,
                                                    BigDecimal serverCalculatedAmount, boolean simulateFailure) {
        Payment payment = new Payment();
        payment.setOrder(order);
        payment.setTransactionRef(generateUniqueTxRef());
        payment.setMethod(method);
        payment.setAmount(serverCalculatedAmount);
        payment.setSimulated(true);
        payment.setSimulationNote(SIMULATED_NOTE);

        if (simulateFailure) {
            payment.setStatus(PaymentStatus.FAILED);
            order.setStatus(OrderStatus.PENDING_PAYMENT);
        } else {
            payment.setStatus(PaymentStatus.PAID);
            payment.setPaidAt(LocalDateTime.now());
            order.setStatus(OrderStatus.CONFIRMED);
        }

        orderRepository.save(order);
        return paymentRepository.save(payment);
    }

    @Transactional
    public PaymentResponse retrySimulatedPayment(User user, Long orderId, RetryPaymentRequest req) {
        Order order = orderRepository.findByIdWithDetails(orderId)
            .orElseThrow(() -> new ResourceNotFoundException("Order not found."));

        if (!order.getUser().getId().equals(user.getId())) {
            throw new ForbiddenException("Cannot pay for another customer's order.");
        }
        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw new BadRequestException("Cannot pay for a cancelled order.");
        }

        Payment payment = paymentRepository.findByOrderId(orderId)
            .orElseThrow(() -> new ResourceNotFoundException("Payment record not found."));

        if (payment.getStatus() == PaymentStatus.PAID) {
            throw new ConflictException("This order has already been paid.");
        }
        if (payment.getStatus() == PaymentStatus.REFUNDED) {
            throw new BadRequestException("This payment has already been refunded.");
        }

        payment.setMethod(req.paymentMethod());
        payment.setTransactionRef(generateUniqueTxRef());
        payment.setAmount(order.getTotalAmount());
        payment.setSimulated(true);
        payment.setSimulationNote(SIMULATED_NOTE);

        if (Boolean.TRUE.equals(req.simulateFailure())) {
            payment.setStatus(PaymentStatus.FAILED);
            order.setStatus(OrderStatus.PENDING_PAYMENT);
            notificationService.notifyUser(
                user, order.getGroupOrder(), order, NotificationType.PAYMENT_UPDATE,
                "Simulated payment declined for " + order.getOrderNumber(),
                "Your simulated payment attempt failed. Please retry from My Orders."
            );
        } else {
            payment.setStatus(PaymentStatus.PAID);
            payment.setPaidAt(LocalDateTime.now());
            order.setStatus(OrderStatus.CONFIRMED);
            notificationService.notifyUser(
                user, order.getGroupOrder(), order, NotificationType.PAYMENT_UPDATE,
                "Payment confirmed for " + order.getOrderNumber(),
                "Simulated " + req.paymentMethod().name() + " payment of ₹" + order.getTotalAmount() + " succeeded."
            );
        }

        orderRepository.save(order);
        return dtoMapper.toPaymentResponse(paymentRepository.save(payment));
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> getMyPayments(User user) {
        return paymentRepository.findByUserId(user.getId()).stream()
            .map(dtoMapper::toPaymentResponse)
            .toList();
    }

    private String generateUniqueTxRef() {
        String ref;
        do {
            ref = "SIM-TX-" + UUID.randomUUID().toString().substring(0, 10).toUpperCase();
        } while (paymentRepository.existsByTransactionRef(ref));
        return ref;
    }
}
