package com.schoolmanagement.file;

import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/files")
public class FileController {

    private final FileStorage storage;

    public FileController(FileStorage storage) {
        this.storage = storage;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> upload(@RequestPart("file") MultipartFile file) {
        FileStorage.StoredFile f = storage.save(file);
        return Map.of("fileName", f.originalName(), "contentType", f.contentType(), "size", f.size(),
                "url", "/api/v1/files/" + f.storageKey());
    }

    @GetMapping("/{key:.+}")
    public ResponseEntity<Resource> download(@PathVariable String key) {
        Resource r = storage.load(key);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(r);
    }
}
