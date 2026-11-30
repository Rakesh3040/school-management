package com.schoolmanagement.file;

import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

/** Abstraction so the local-disk implementation can be swapped for S3 (presigned URLs) in AWS. */
public interface FileStorage {
    StoredFile save(MultipartFile file);
    Resource load(String storageKey);

    record StoredFile(String storageKey, String originalName, String contentType, long size) {}
}
