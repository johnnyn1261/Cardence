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
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class StudyService {

    private final StudyLogRepository studyLogRepository;
    private final CardRepository cardRepository;
    private final UserRepository userRepository;
    private final StudySessionRepository studySessionRepository;

    public StudyService(StudyLogRepository studyLogRepository, CardRepository cardRepository, UserRepository userRepository, StudySessionRepository studySessionRepository) {
        this.studyLogRepository = studyLogRepository;
        this.cardRepository = cardRepository;
        this.userRepository = userRepository;
        this.studySessionRepository = studySessionRepository;
    }

    @Transactional
    public void logStudy(String username, Long cardId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        Card card = cardRepository.findById(cardId)
                .orElseThrow(() -> new IllegalArgumentException("Card not found"));

        StudyLog log = new StudyLog(user, card);
        studyLogRepository.save(log);
    }

    @Transactional(readOnly = true)
    public StudyAnalyticsResponse getAnalytics(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Instant oneWeekAgo = Instant.now().minus(7, ChronoUnit.DAYS);
        
        // Count total card practice logs in the past week
        long cardsPracticed = studyLogRepository.countTotalCardsPracticedSince(user.getId(), oneWeekAgo);

        // Fetch distinct study dates in the last 30 days to compute the streak
        Instant thirtyDaysAgo = Instant.now().minus(30, ChronoUnit.DAYS);
        List<java.sql.Date> dbDates = studyLogRepository.findDistinctStudyDatesSince(user.getId(), thirtyDaysAgo);

        long streak = calculateStreak(dbDates);

        long totalSeconds = studySessionRepository.sumDurationSecondsByUserId(user.getId());
        long totalMinutes = totalSeconds / 60;

        return new StudyAnalyticsResponse(cardsPracticed, streak, totalMinutes);
    }

    @Transactional
    public void logSession(String username, Integer durationSeconds) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        StudySession session = new StudySession(user, durationSeconds);
        studySessionRepository.save(session);
    }

    private long calculateStreak(List<java.sql.Date> dbDates) {
        if (dbDates.isEmpty()) {
            return 0;
        }

        Set<LocalDate> studyDates = dbDates.stream()
                .map(java.sql.Date::toLocalDate)
                .collect(Collectors.toSet());

        LocalDate today = LocalDate.now();
        LocalDate yesterday = today.minusDays(1);

        // Check if user studied today or yesterday
        if (!studyDates.contains(today) && !studyDates.contains(yesterday)) {
            return 0;
        }

        long streak = 0;
        LocalDate currentCheck = studyDates.contains(today) ? today : yesterday;

        while (studyDates.contains(currentCheck)) {
            streak++;
            currentCheck = currentCheck.minusDays(1);
        }

        return streak;
    }
}
