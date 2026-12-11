package com.groupcart.controller;

import com.groupcart.dto.response.CommunityResponse;
import com.groupcart.dto.response.PickupPointResponse;
import com.groupcart.service.CommunityService;
import com.groupcart.service.PickupPointService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class CommunityController {

    private final CommunityService communityService;
    private final PickupPointService pickupPointService;

    public CommunityController(CommunityService communityService, PickupPointService pickupPointService) {
        this.communityService = communityService;
        this.pickupPointService = pickupPointService;
    }

    @GetMapping("/communities")
    public List<CommunityResponse> listCommunities() {
        return communityService.getActiveCommunities();
    }

    @GetMapping("/pickup-points")
    public List<PickupPointResponse> listPickupPoints(@RequestParam(required = false) Long communityId) {
        return pickupPointService.getActivePickupPoints(communityId);
    }
}
