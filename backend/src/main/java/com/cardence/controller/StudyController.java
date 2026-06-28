package com.cardence.controller;

import com.cardence.dto.StudyAnalyticsResponse;
import com.cardence.dto.StudyLogRequest;
import com.cardence.dto.StudySessionRequest;
import com.cardence.service.StudyService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/study")
public class StudyController {

    private final StudyService studyService;

    public StudyController(StudyService studyService) {
        this.studyService = studyService;
    }

    @PostMapping("/log")
    public ResponseEntity<?> logStudy(
            @Valid @RequestBody StudyLogRequest request,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        studyService.logStudy(userDetails.getUsername(), request.cardId());
        return ResponseEntity.ok().build();
    }

    @PostMapping("/session")
    public ResponseEntity<?> logSession(
            @Valid @RequestBody StudySessionRequest request,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        studyService.logSession(userDetails.getUsername(), request.durationSeconds());
        return ResponseEntity.ok().build();
    }

    @GetMapping("/analytics")
    public ResponseEntity<StudyAnalyticsResponse> getAnalytics(
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        StudyAnalyticsResponse analytics = studyService.getAnalytics(userDetails.getUsername());
        return ResponseEntity.ok(analytics);
    }
}
