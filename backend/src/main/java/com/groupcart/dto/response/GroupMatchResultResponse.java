package com.groupcart.dto.response;

import java.util.List;

public record GroupMatchResultResponse(
    boolean matchedExistingGroup,
    boolean createdNewGroup,
    String matchStrategy,
    String explanation,
    int evaluatedCandidateCount,
    List<String> matchedCriteria,
    GroupOrderResponse groupOrder
) {}
