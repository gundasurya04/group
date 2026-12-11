package com.groupcart.service;

import com.groupcart.dto.request.AdminCommunityRequest;
import com.groupcart.dto.response.CommunityResponse;
import com.groupcart.entity.Community;
import com.groupcart.entity.enums.CommunityType;
import com.groupcart.exception.ConflictException;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.CommunityRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CommunityService {

    private final CommunityRepository communityRepository;
    private final DtoMapper dtoMapper;

    public CommunityService(CommunityRepository communityRepository, DtoMapper dtoMapper) {
        this.communityRepository = communityRepository;
        this.dtoMapper = dtoMapper;
    }

    @Transactional(readOnly = true)
    public List<CommunityResponse> getActiveCommunities() {
        return communityRepository.findByActiveTrueOrderByNameAsc().stream()
            .map(dtoMapper::toCommunityResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<CommunityResponse> getAllCommunities() {
        return communityRepository.findAll().stream()
            .map(dtoMapper::toCommunityResponse)
            .toList();
    }

    @Transactional
    public CommunityResponse createCommunity(AdminCommunityRequest req) {
        if (communityRepository.existsByCode(req.code().trim().toUpperCase())) {
            throw new ConflictException("Community code already exists: " + req.code());
        }
        Community c = new Community();
        applyFields(c, req);
        return dtoMapper.toCommunityResponse(communityRepository.save(c));
    }

    @Transactional
    public CommunityResponse updateCommunity(Long id, AdminCommunityRequest req) {
        Community c = communityRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Community not found: " + id));
        applyFields(c, req);
        return dtoMapper.toCommunityResponse(communityRepository.save(c));
    }

    private void applyFields(Community c, AdminCommunityRequest req) {
        c.setCode(req.code().trim().toUpperCase());
        c.setName(req.name().trim());
        c.setCommunityType(req.communityType() != null ? req.communityType() : CommunityType.GATED);
        c.setCity(req.city().trim());
        c.setPostalCode(req.postalCode().trim());
        c.setZoneName(req.zoneName().trim());
        c.setCenterLatitude(req.centerLatitude());
        c.setCenterLongitude(req.centerLongitude());
        if (req.active() != null) {
            c.setActive(req.active());
        }
    }
}
