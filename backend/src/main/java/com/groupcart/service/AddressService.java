package com.groupcart.service;

import com.groupcart.dto.request.CreateAddressRequest;
import com.groupcart.dto.response.AddressResponse;
import com.groupcart.entity.Address;
import com.groupcart.entity.Community;
import com.groupcart.entity.User;
import com.groupcart.entity.enums.CommunityType;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.AddressRepository;
import com.groupcart.repository.CommunityRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AddressService {

    private final AddressRepository addressRepository;
    private final CommunityRepository communityRepository;
    private final DtoMapper dtoMapper;

    public AddressService(
        AddressRepository addressRepository,
        CommunityRepository communityRepository,
        DtoMapper dtoMapper
    ) {
        this.addressRepository = addressRepository;
        this.communityRepository = communityRepository;
        this.dtoMapper = dtoMapper;
    }

    @Transactional(readOnly = true)
    public List<AddressResponse> getMyAddresses(User user) {
        return addressRepository.findByUserIdWithCommunity(user.getId()).stream()
            .map(dtoMapper::toAddressResponse)
            .toList();
    }

    @Transactional
    public AddressResponse createAddress(User user, CreateAddressRequest req) {
        Community community = communityRepository.findById(req.communityId())
            .orElseThrow(() -> new ResourceNotFoundException("Community not found."));

        List<Address> existing = addressRepository.findByUserIdWithCommunity(user.getId());
        boolean shouldBeDefault = Boolean.TRUE.equals(req.isDefault()) || existing.isEmpty();

        if (shouldBeDefault) {
            for (Address a : existing) {
                a.setIsDefault(false);
            }
            addressRepository.saveAll(existing);
        }

        CommunityType type = req.communityType() != null ? req.communityType() : community.getCommunityType();

        Address address = new Address();
        address.setUser(user);
        address.setCommunity(community);
        address.setCommunityType(type);
        address.setLabel(req.label().trim());
        address.setCommunityNameInput(req.communityNameInput() != null && !req.communityNameInput().isBlank()
            ? req.communityNameInput().trim() : community.getName());
        address.setStreetLine1(req.streetLine1().trim());
        address.setStreetLine2(req.streetLine2() != null ? req.streetLine2().trim() : null);
        address.setApartmentOrHouse(req.apartmentOrHouse().trim());
        address.setFlatNumber(req.flatNumber() != null && !req.flatNumber().isBlank() ? req.flatNumber().trim() : null);
        address.setLocality(req.locality() != null && !req.locality().isBlank() ? req.locality().trim() : null);
        address.setLandmark(req.landmark() != null ? req.landmark().trim() : null);
        address.setPostalCode(req.postalCode().trim());
        address.setIsDefault(shouldBeDefault);

        return dtoMapper.toAddressResponse(addressRepository.save(address));
    }

    @Transactional
    public AddressResponse setDefaultAddress(User user, Long addressId) {
        Address target = addressRepository.findByIdAndUserIdWithCommunity(addressId, user.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Address not found."));

        List<Address> all = addressRepository.findByUserIdWithCommunity(user.getId());
        for (Address a : all) {
            a.setIsDefault(a.getId().equals(addressId));
        }
        addressRepository.saveAll(all);
        return dtoMapper.toAddressResponse(target);
    }

    @Transactional
    public void deleteAddress(User user, Long addressId) {
        Address target = addressRepository.findByIdAndUserIdWithCommunity(addressId, user.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Address not found."));
        addressRepository.delete(target);
    }
}
