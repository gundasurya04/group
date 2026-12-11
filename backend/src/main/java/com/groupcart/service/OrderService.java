package com.groupcart.service;

import com.groupcart.dto.response.OrderResponse;
import com.groupcart.entity.Delivery;
import com.groupcart.entity.Order;
import com.groupcart.entity.Payment;
import com.groupcart.entity.User;
import com.groupcart.entity.enums.Role;
import com.groupcart.exception.ForbiddenException;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.DeliveryRepository;
import com.groupcart.repository.OrderRepository;
import com.groupcart.repository.PaymentRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final DeliveryRepository deliveryRepository;
    private final DtoMapper dtoMapper;

    public OrderService(
        OrderRepository orderRepository,
        PaymentRepository paymentRepository,
        DeliveryRepository deliveryRepository,
        DtoMapper dtoMapper
    ) {
        this.orderRepository = orderRepository;
        this.paymentRepository = paymentRepository;
        this.deliveryRepository = deliveryRepository;
        this.dtoMapper = dtoMapper;
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getMyOrders(User user) {
        return orderRepository.findByUserIdWithDetails(user.getId()).stream()
            .map(this::hydrateOrderResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrderById(User user, Long orderId) {
        Order order = orderRepository.findByIdWithDetails(orderId)
            .orElseThrow(() -> new ResourceNotFoundException("Order not found."));
        if (!order.getUser().getId().equals(user.getId()) && user.getRole() != Role.ADMIN) {
            throw new ForbiddenException("You do not have access to this order.");
        }
        return hydrateOrderResponse(order);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getAllOrdersAdmin() {
        return orderRepository.findAllWithDetails().stream()
            .map(o -> {
                Order full = orderRepository.findByIdWithDetails(o.getId()).orElse(o);
                return hydrateOrderResponse(full);
            })
            .toList();
    }

    private OrderResponse hydrateOrderResponse(Order order) {
        Payment payment = paymentRepository.findByOrderId(order.getId()).orElse(null);
        Delivery delivery = deliveryRepository.findByOrderIdWithDetails(order.getId()).orElse(null);
        return dtoMapper.toOrderResponse(order, payment, delivery);
    }
}
