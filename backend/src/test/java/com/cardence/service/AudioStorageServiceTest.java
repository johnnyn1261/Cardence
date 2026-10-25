package com.cardence.service;

import io.minio.GetPresignedObjectUrlArgs;
import io.minio.MinioClient;
import io.minio.RemoveObjectArgs;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AudioStorageServiceTest {

    @Mock
    private MinioClient minioClient;

    @Mock
    private MinioClient externalMinioClient;

    private AudioStorageService audioStorageService;

    @BeforeEach
    void setUp() {
        audioStorageService = new AudioStorageService(
                minioClient,
                "cardence-audio",
                "http://localhost:9000",
                "minioadmin",
                "minioadmin"
        );
        ReflectionTestUtils.setField(audioStorageService, "externalMinioClient", externalMinioClient);
    }

    @Test
    void generateUploadUrl_Success() throws Exception {
        String objectKey = "user_1/deck_2/clip.webm";
        String expectedUrl = "http://localhost:9000/cardence-audio/user_1/deck_2/clip.webm?signature=abc";
        when(externalMinioClient.getPresignedObjectUrl(any(GetPresignedObjectUrlArgs.class)))
                .thenReturn(expectedUrl);

        String actualUrl = audioStorageService.generateUploadUrl(objectKey);

        assertEquals(expectedUrl, actualUrl);
        verify(externalMinioClient).getPresignedObjectUrl(any(GetPresignedObjectUrlArgs.class));
    }

    @Test
    void generateUploadUrl_WhenExceptionThrown_ThrowsRuntimeException() throws Exception {
        when(externalMinioClient.getPresignedObjectUrl(any(GetPresignedObjectUrlArgs.class)))
                .thenThrow(new RuntimeException("MinIO failure"));

        RuntimeException ex = assertThrows(RuntimeException.class,
                () -> audioStorageService.generateUploadUrl("user_1/deck_2/clip.webm"));

        assertEquals("Failed to generate upload URL", ex.getMessage());
    }

    @Test
    void getPublicUrl_ReturnsFormattedUrl() {
        String objectKey = "user_1/deck_2/clip.webm";
        String url = audioStorageService.getPublicUrl(objectKey);

        assertEquals("http://localhost:9000/cardence-audio/user_1/deck_2/clip.webm", url);
    }

    @Test
    void deleteObject_Success() throws Exception {
        String objectKey = "user_1/deck_2/clip.webm";

        assertDoesNotThrow(() -> audioStorageService.deleteObject(objectKey));

        verify(minioClient).removeObject(any(RemoveObjectArgs.class));
    }

    @Test
    void deleteObject_WhenExceptionThrown_ThrowsRuntimeException() throws Exception {
        doThrow(new RuntimeException("Delete error"))
                .when(minioClient).removeObject(any(RemoveObjectArgs.class));

        RuntimeException ex = assertThrows(RuntimeException.class,
                () -> audioStorageService.deleteObject("user_1/deck_2/clip.webm"));

        assertEquals("Failed to delete audio file", ex.getMessage());
    }
}
