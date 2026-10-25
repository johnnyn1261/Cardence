package com.cardence.service;

import com.cardence.dto.StudyAnalyticsResponse;
import com.cardence.model.Card;
import com.cardence.model.StudyLog;
import com.cardence.model.StudySession;
import com.cardence.model.User;
import com.cardence.repository.CardRepository;
import com.cardence.repository.StudyLogRepository;
import com.cardence.repository.StudySessionRepository;
import com.cardence.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class StudyServiceTest {

    @Mock
    private StudyLogRepository studyLogRepository;

    @Mock
    private CardRepository cardRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private StudySessionRepository studySessionRepository;

    private StudyService studyService;
    private User user;

    @BeforeEach
    void setUp() {
        studyService = new StudyService(studyLogRepository, cardRepository, userRepository, studySessionRepository);
        user = new User("alice", "alice@example.com", "hash");
        user.setId(1L);
    }

    @Test
    void logStudy_Success() {
        Card card = new Card();
        card.setId(10L);
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(user));
        when(cardRepository.findById(10L)).thenReturn(Optional.of(card));

        studyService.logStudy("alice", 10L);

        ArgumentCaptor<StudyLog> captor = ArgumentCaptor.forClass(StudyLog.class);
        verify(studyLogRepository).save(captor.capture());
        assertEquals(user, captor.getValue().getUser());
        assertEquals(card, captor.getValue().getCard());
        assertNotNull(captor.getValue().getStudiedAt());
    }

    @Test
    void logStudy_UserNotFound_ThrowsException() {
        when(userRepository.findByUsername("unknown")).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class, () -> studyService.logStudy("unknown", 10L));
    }

    @Test
    void logStudy_CardNotFound_ThrowsException() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(user));
        when(cardRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class, () -> studyService.logStudy("alice", 99L));
    }

    @Test
    void logSession_Success() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(user));

        studyService.logSession("alice", 180);

        ArgumentCaptor<StudySession> captor = ArgumentCaptor.forClass(StudySession.class);
        verify(studySessionRepository).save(captor.capture());
        assertEquals(user, captor.getValue().getUser());
        assertEquals(180, captor.getValue().getDurationSeconds());
    }

    @Test
    void logSession_UserNotFound_ThrowsException() {
        when(userRepository.findByUsername("unknown")).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class, () -> studyService.logSession("unknown", 60));
    }

    @Test
    void getAnalytics_WithActiveStreakFromToday() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(user));
        when(studyLogRepository.countTotalCardsPracticedSince(eq(1L), any(Instant.class))).thenReturn(42L);
        LocalDate today = LocalDate.now();
        List<Date> dates = List.of(
                Date.valueOf(today),
                Date.valueOf(today.minusDays(1)),
                Date.valueOf(today.minusDays(2)),
                Date.valueOf(today.minusDays(4))
        );
        when(studyLogRepository.findDistinctStudyDatesSince(eq(1L), any(Instant.class))).thenReturn(dates);
        when(studySessionRepository.sumDurationSecondsByUserId(1L)).thenReturn(360L);

        StudyAnalyticsResponse response = studyService.getAnalytics("alice");

        assertEquals(42L, response.cardsPracticedPastWeek());
        assertEquals(3L, response.currentStreak());
        assertEquals(6L, response.totalStudyTimeMinutes());
    }

    @Test
    void getAnalytics_WithStreakStartingYesterday() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(user));
        when(studyLogRepository.countTotalCardsPracticedSince(eq(1L), any(Instant.class))).thenReturn(10L);
        LocalDate yesterday = LocalDate.now().minusDays(1);
        List<Date> dates = List.of(
                Date.valueOf(yesterday),
                Date.valueOf(yesterday.minusDays(1))
        );
        when(studyLogRepository.findDistinctStudyDatesSince(eq(1L), any(Instant.class))).thenReturn(dates);
        when(studySessionRepository.sumDurationSecondsByUserId(1L)).thenReturn(120L);

        StudyAnalyticsResponse response = studyService.getAnalytics("alice");

        assertEquals(10L, response.cardsPracticedPastWeek());
        assertEquals(2L, response.currentStreak());
        assertEquals(2L, response.totalStudyTimeMinutes());
    }

    @Test
    void getAnalytics_WithBrokenStreakAndEmptyDates() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(user));
        when(studyLogRepository.countTotalCardsPracticedSince(eq(1L), any(Instant.class))).thenReturn(0L);
        when(studyLogRepository.findDistinctStudyDatesSince(eq(1L), any(Instant.class)))
                .thenReturn(Collections.emptyList());
        when(studySessionRepository.sumDurationSecondsByUserId(1L)).thenReturn(0L);

        StudyAnalyticsResponse emptyResponse = studyService.getAnalytics("alice");
        assertEquals(0L, emptyResponse.currentStreak());

        // Also test when last study date was 3 days ago
        when(studyLogRepository.findDistinctStudyDatesSince(eq(1L), any(Instant.class)))
                .thenReturn(List.of(Date.valueOf(LocalDate.now().minusDays(3))));

        StudyAnalyticsResponse oldStudyResponse = studyService.getAnalytics("alice");
        assertEquals(0L, oldStudyResponse.currentStreak());
    }

    @Test
    void getAnalytics_UserNotFound_ThrowsException() {
        when(userRepository.findByUsername("unknown")).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class, () -> studyService.getAnalytics("unknown"));
    }
}
