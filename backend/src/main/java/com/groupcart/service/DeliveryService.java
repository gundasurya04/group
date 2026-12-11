package com.groupcart.service;

import com.groupcart.dto.response.DeliveryResponse;
import com.groupcart.entity.Address;
import com.groupcart.entity.Delivery;
import com.groupcart.entity.GroupOrder;
import com.groupcart.entity.Order;
import com.groupcart.entity.PickupPoint;
import com.groupcart.entity.User;
import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.DeliveryStatus;
import com.groupcart.exception.ForbiddenException;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.DeliveryRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DeliveryService {

    public static final String SIMULATED_NOTE =
        "SIMULATED DELIVERY INTEGRATION: Route dispatch, courier assignment, and status milestones are simulated locally.";

    private final DeliveryRepository deliveryRepository;
    private final DtoMapper dtoMapper;

    public DeliveryService(DeliveryRepository deliveryRepository, DtoMapper dtoMapper) {
        this.deliveryRepository = deliveryRepository;
        this.dtoMapper = dtoMapper;
    }

    @Transactional
    public Delivery createSimulatedDelivery(Order order, GroupOrder group, DeliveryMethod method,
                                            PickupPoint pickupPoint, Address address) {
        Delivery delivery = new Delivery();
        delivery.setOrder(order);
        delivery.setGroupOrder(group);
        delivery.setDeliveryMethod(method);
        delivery.setPickupPoint(pickupPoint);
        delivery.setAddress(address);
        delivery.setTrackingCode(generateUniqueTrackingCode(group.getCommunity().getCode()));
        delivery.setCourierName(method == DeliveryMethod.COMMON_PICKUP
            ? "GroupCart Community Runner (Simulated)"
            : "GroupCart Doorstep Partner (Simulated)");
        delivery.setStatus(DeliveryStatus.SCHEDULED);
        delivery.setEstimatedWindow(method == DeliveryMethod.COMMON_PICKUP
            ? "Consolidated drop after group target confirmation"
            : "Doorstep delivery window after store consolidation");
        delivery.setSimulated(true);
        delivery.setSimulationNote(SIMULATED_NOTE);
        return deliveryRepository.save(delivery);
    }

    @Transactional(readOnly = true)
    public List<DeliveryResponse> getMyDeliveries(User user) {
        return deliveryRepository.findByUserIdWithDetails(user.getId()).stream()
            .map(dtoMapper::toDeliveryResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public DeliveryResponse getDeliveryByOrder(User user, Long orderId) {
        Delivery d = deliveryRepository.findByOrderIdWithDetails(orderId)
            .orElseThrow(() -> new ResourceNotFoundException("Delivery record not found for order."));
        if (!d.getOrder().getUser().getId().equals(user.getId())
            && !user.getRole().name().equals("ADMIN")) {
            throw new ForbiddenException("You do not have access to this delivery tracking.");
        }
        return dtoMapper.toDeliveryResponse(d);
    }

    private String generateUniqueTrackingCode(String communityCode) {
        String prefix = communityCode.split("-")[0];
        String code;
        do {
            code = "SIM-TRK-" + prefix + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        } while (deliveryRepository.existsByTrackingCode(code));
        return code;
    }
}
