package com.cardence.repository;

import com.cardence.model.StudySession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface StudySessionRepository extends JpaRepository<StudySession, Long> {

    @Query(value = "SELECT COALESCE(SUM(duration_seconds), 0) FROM study_sessions WHERE user_id = :userId", nativeQuery = true)
    long sumDurationSecondsByUserId(@Param("userId") Long userId);
}
