package com.schoolmanagement.file;

import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Locale;
import java.util.regex.Pattern;

@Service
public class PhotoStorageService {

    private static final long MAX_SIZE = 2 * 1024 * 1024;
    private static final Pattern PHOTO_KEY = Pattern.compile("^[a-f0-9\\-]{36}\\.(png|jpe?g)$");
    private static final byte[] PNG_HEADER = {(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a};
    private final FileStorage storage;

    public PhotoStorageService(FileStorage storage) {
        this.storage = storage;
    }

    public String store(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new BadRequestException("Choose a photo to upload");
        if (file.getSize() > MAX_SIZE) throw new BadRequestException("Photo must be 2 MB or smaller");

        String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        String filename = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase(Locale.ROOT);
        boolean png = contentType.equals("image/png") && filename.endsWith(".png");
        boolean jpeg = contentType.equals("image/jpeg") && (filename.endsWith(".jpg") || filename.endsWith(".jpeg"));
        if (!png && !jpeg) throw new BadRequestException("Photo must be a PNG or JPEG image");

        try {
            byte[] bytes = file.getBytes();
            if (png ? !hasPngHeader(bytes) : !hasJpegHeader(bytes)) {
                throw new BadRequestException("Photo contents do not match the image type");
            }
        } catch (IOException e) {
            throw new BadRequestException("Could not read the uploaded photo");
        }
        return storage.save(file).storageKey();
    }

    public Photo load(String storageKey) {
        if (storageKey == null || !PHOTO_KEY.matcher(storageKey).matches()) {
            throw new ResourceNotFoundException("Photo", storageKey);
        }
        MediaType contentType = storageKey.endsWith(".png") ? MediaType.IMAGE_PNG : MediaType.IMAGE_JPEG;
        Resource resource = storage.load(storageKey);
        return new Photo(resource, contentType);
    }

    private static boolean hasPngHeader(byte[] bytes) {
        if (bytes.length < PNG_HEADER.length) return false;
        for (int i = 0; i < PNG_HEADER.length; i++) if (bytes[i] != PNG_HEADER[i]) return false;
        return true;
    }

    private static boolean hasJpegHeader(byte[] bytes) {
        return bytes.length >= 3 && bytes[0] == (byte) 0xff && bytes[1] == (byte) 0xd8 && bytes[2] == (byte) 0xff;
    }

    public record Photo(Resource resource, MediaType contentType) {}
}
