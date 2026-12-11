package com.groupcart.service;

import com.groupcart.dto.request.AdminStoreRequest;
import com.groupcart.dto.response.StoreResponse;
import com.groupcart.entity.Community;
import com.groupcart.entity.Store;
import com.groupcart.entity.enums.DeliveryAllocationMethod;
import java.math.BigDecimal;
import com.groupcart.exception.ConflictException;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.CommunityRepository;
import com.groupcart.repository.StoreRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StoreService {

    private final StoreRepository storeRepository;
    private final CommunityRepository communityRepository;
    private final DtoMapper dtoMapper;

    public StoreService(StoreRepository storeRepository, CommunityRepository communityRepository, DtoMapper dtoMapper) {
        this.storeRepository = storeRepository;
        this.communityRepository = communityRepository;
        this.dtoMapper = dtoMapper;
    }

    @Transactional(readOnly = true)
    public List<StoreResponse> getActiveStores() {
        return storeRepository.findAllActiveWithCommunity().stream()
            .map(dtoMapper::toStoreResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<StoreResponse> getAllStores() {
        return storeRepository.findAllWithCommunity().stream()
            .map(dtoMapper::toStoreResponse)
            .toList();
    }

    @Transactional
    public StoreResponse createStore(AdminStoreRequest req) {
        if (storeRepository.existsByCode(req.code().trim().toUpperCase())) {
            throw new ConflictException("Store code already exists: " + req.code());
        }
        Store store = new Store();
        applyFields(store, req);
        return dtoMapper.toStoreResponse(storeRepository.save(store));
    }

    @Transactional
    public StoreResponse updateStore(Long id, AdminStoreRequest req) {
        Store store = storeRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Store not found: " + id));
        applyFields(store, req);
        return dtoMapper.toStoreResponse(storeRepository.save(store));
    }

    private void applyFields(Store s, AdminStoreRequest req) {
        Community community = communityRepository.findById(req.communityId())
            .orElseThrow(() -> new ResourceNotFoundException("Community not found."));
        s.setCode(req.code().trim().toUpperCase());
        s.setName(req.name().trim());
        s.setDescription(req.description().trim());
        s.setCommunity(community);
        s.setAddressText(req.addressText().trim());
        s.setMinimumOrderValue(req.minimumOrderValue());
        s.setBaseDeliveryFee(req.baseDeliveryFee());
        s.setDoorstepSurcharge(req.doorstepSurcharge());
        s.setTaxRatePercent(req.taxRatePercent() != null ? req.taxRatePercent() : BigDecimal.ZERO);
        s.setDefaultAllocationMethod(req.defaultAllocationMethod() != null
            ? req.defaultAllocationMethod() : DeliveryAllocationMethod.EQUAL);
        s.setAdminConfiguredDeliveryShare(req.adminConfiguredDeliveryShare());
        s.setMaxGroupMembersDefault(req.maxGroupMembersDefault());
        s.setOpeningHours(req.openingHours().trim());
        if (req.active() != null) {
            s.setActive(req.active());
        }
    }
}
