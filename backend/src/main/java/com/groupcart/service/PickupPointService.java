package com.groupcart.service;

import com.groupcart.dto.request.AdminPickupPointRequest;
import com.groupcart.dto.response.PickupPointResponse;
import com.groupcart.entity.Community;
import com.groupcart.entity.PickupPoint;
import com.groupcart.entity.enums.PickupHubCategory;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.CommunityRepository;
import com.groupcart.repository.PickupPointRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PickupPointService {

    private final PickupPointRepository pickupPointRepository;
    private final CommunityRepository communityRepository;
    private final DtoMapper dtoMapper;

    public PickupPointService(
        PickupPointRepository pickupPointRepository,
        CommunityRepository communityRepository,
        DtoMapper dtoMapper
    ) {
        this.pickupPointRepository = pickupPointRepository;
        this.communityRepository = communityRepository;
        this.dtoMapper = dtoMapper;
    }

    @Transactional(readOnly = true)
    public List<PickupPointResponse> getActivePickupPoints(Long communityId) {
        List<PickupPoint> list = (communityId != null)
            ? pickupPointRepository.findActiveByCommunityId(communityId)
            : pickupPointRepository.findAllActiveWithCommunity();
        return list.stream().map(dtoMapper::toPickupPointResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<PickupPointResponse> getAllPickupPoints() {
        return pickupPointRepository.findAllWithCommunity().stream()
            .map(dtoMapper::toPickupPointResponse)
            .toList();
    }

    @Transactional
    public PickupPointResponse createPickupPoint(AdminPickupPointRequest req) {
        PickupPoint pp = new PickupPoint();
        applyFields(pp, req);
        return dtoMapper.toPickupPointResponse(pickupPointRepository.save(pp));
    }

    @Transactional
    public PickupPointResponse updatePickupPoint(Long id, AdminPickupPointRequest req) {
        PickupPoint pp = pickupPointRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Pickup point not found: " + id));
        applyFields(pp, req);
        return dtoMapper.toPickupPointResponse(pickupPointRepository.save(pp));
    }

    private void applyFields(PickupPoint pp, AdminPickupPointRequest req) {
        Community community = communityRepository.findById(req.communityId())
            .orElseThrow(() -> new ResourceNotFoundException("Community not found."));
        pp.setCommunity(community);
        pp.setHubCategory(req.hubCategory() != null ? req.hubCategory() : PickupHubCategory.CLUBHOUSE);
        pp.setName(req.name().trim());
        pp.setLandmark(req.landmark().trim());
        pp.setAddressText(req.addressText().trim());
        pp.setInstructions(req.instructions().trim());
        pp.setMaxDailyCapacity(req.maxDailyCapacity());
        if (req.active() != null) {
            pp.setActive(req.active());
        }
    }
}
