package com.cardence.repository;

import com.cardence.model.StudyLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface StudyLogRepository extends JpaRepository<StudyLog, Long> {

    @Query(value = "SELECT COUNT(DISTINCT card_id) FROM study_logs WHERE user_id = :userId AND studied_at >= :since", nativeQuery = true)
    long countUniqueCardsPracticedSince(@Param("userId") Long userId, @Param("since") Instant since);

    @Query(value = "SELECT COUNT(id) FROM study_logs WHERE user_id = :userId AND studied_at >= :since", nativeQuery = true)
    long countTotalCardsPracticedSince(@Param("userId") Long userId, @Param("since") Instant since);

    @Query(value = "SELECT DISTINCT CAST(studied_at AS DATE) FROM study_logs WHERE user_id = :userId AND studied_at >= :since ORDER BY CAST(studied_at AS DATE) DESC", nativeQuery = true)
    List<java.sql.Date> findDistinctStudyDatesSince(@Param("userId") Long userId, @Param("since") Instant since);
}
