package com.schoolmanagement.file;

import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import com.schoolmanagement.tenant.TenantContext;
import com.schoolmanagement.tenant.TenantException;

@Component
public class LocalFileStorage implements FileStorage {

    /** extension -> MIME prefix(es) that are accepted for it. */
    private static final Map<String, String> ALLOWED = Map.ofEntries(
            Map.entry("pdf", "application/pdf"), Map.entry("png", "image/png"), Map.entry("jpg", "image/jpeg"),
            Map.entry("jpeg", "image/jpeg"), Map.entry("txt", "text/plain"), Map.entry("csv", "text/csv"),
            Map.entry("doc", "application/msword"), Map.entry("docx", "application/vnd.openxmlformats"),
            Map.entry("xls", "application/vnd.ms-excel"), Map.entry("xlsx", "application/vnd.openxmlformats"),
            Map.entry("ppt", "application/vnd.ms-powerpoint"), Map.entry("pptx", "application/vnd.openxmlformats"),
            Map.entry("mp4", "video/mp4"));
    private static final Pattern KEY = Pattern.compile("^[a-f0-9\\-]{36}\\.[a-z0-9]{2,5}$");

    private final Path root;
    private final Path tenantsRoot;

    public LocalFileStorage(@Value("${app.storage.path:./uploads}") String path) throws IOException {
        this.root = Path.of(path).toAbsolutePath().normalize();
        Files.createDirectories(root);
        this.tenantsRoot = root.resolve("tenants").normalize();
        Files.createDirectories(tenantsRoot);
    }

    @Override
    public StoredFile save(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new BadRequestException("File is empty");
        String original = file.getOriginalFilename() == null ? "file" : file.getOriginalFilename();
        int dot = original.lastIndexOf('.');
        String ext = dot < 0 ? "" : original.substring(dot + 1).toLowerCase(Locale.ROOT);
        String mime = ALLOWED.get(ext);
        if (mime == null) throw new BadRequestException("File type not allowed: ." + ext);
        String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        if (!contentType.startsWith(mime)) throw new BadRequestException("File content does not match its extension");

        String key = UUID.randomUUID() + "." + ext;             // never trust the client's file name
        try {
            Path tenantDirectory = tenantDirectory();
            Files.createDirectories(tenantDirectory);
            Files.copy(file.getInputStream(), tenantDirectory.resolve(key), StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new IllegalStateException("Could not store file", e);
        }
        return new StoredFile(key, original, contentType, file.getSize());
    }

    @Override
    public Resource load(String storageKey) {
        if (!KEY.matcher(storageKey).matches()) throw new ResourceNotFoundException("File", storageKey);
        Path p = tenantDirectory().resolve(storageKey).normalize();
        if (!p.startsWith(tenantDirectory()) || !Files.exists(p)) throw new ResourceNotFoundException("File", storageKey);
        return new FileSystemResource(p);
    }

    private Path tenantDirectory() {
        String domain = TenantContext.domainName();
        if (domain == null) throw TenantException.missing();
        String safeDomain = domain.replaceAll("[^a-z0-9.-]", "_");
        return tenantsRoot.resolve(safeDomain).normalize();
    }
}
