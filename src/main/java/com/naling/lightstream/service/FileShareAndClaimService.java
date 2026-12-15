package com.naling.lightstream.service;


import com.naling.lightstream.dto.ClaimInfoResponse;
import com.naling.lightstream.dto.ShareResponse;
import com.naling.lightstream.exception.ClaimNotFoundException;
import com.naling.lightstream.model.ClaimMode;
import com.naling.lightstream.model.FileMetadata;
import com.naling.lightstream.model.ShareEntry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.databind.ObjectMapper;

import java.time.Duration;
import java.time.Instant;

@Service
public class FileShareAndClaimService {
    private final FileStorageService fileStorageService;
    private final CodeService codeService;
    private final HistoryService historyService;
    private final ObjectMapper objectMapper;
    private final long ttlMinutes;
    private static final Logger log = LoggerFactory.getLogger(FileShareAndClaimService.class);

    public FileShareAndClaimService(FileStorageService fileStorageService, CodeService codeService, HistoryService historyService,
                            ObjectMapper objectMapper,
                            @Value("${lightstream.file.ttl-minutes}") long ttlMinutes){
        this.fileStorageService = fileStorageService;
        this.codeService = codeService;
        this.historyService = historyService;
        this.objectMapper = objectMapper;
        this.ttlMinutes = ttlMinutes;
    }

    public ShareResponse share(Long userId, MultipartFile file, ClaimMode mode){
        String objKey = fileStorageService.upload(file);
        // some clients send a file without a name or type, ContentDisposition...filename(null) would fail when the file is claimed
        String fileName = StringUtils.hasText(file.getOriginalFilename()) ? file.getOriginalFilename() : "file";
        String contentType = StringUtils.hasText(file.getContentType()) ? file.getContentType() : "application/octet-stream";// it represents unknown
        String code = null;
        try {
            FileMetadata metadata = new FileMetadata(objKey, fileName, contentType, file.getSize());
            String json = objectMapper.writeValueAsString(new ShareEntry(metadata, mode));
            Duration ttl = Duration.ofMinutes(ttlMinutes);
            code = codeService.reserve(json, ttl);
            if (userId != null) {
                historyService.recordShared(userId, metadata);
            }
            return new ShareResponse(code, mode, Instant.now().plus(ttl));
        } catch (RuntimeException e){
            // Delete the code in redis and the file in rustfs
            if (code != null){
                codeService.consume(code);
            }
            fileStorageService.delete(objKey);
            throw e;
        }

    }

    public FileMetadata claim(Long userId, String code){
        String json = codeService.peek(code);
        // unknown or expired code
        if (json == null) {
            return null;
        }
        ShareEntry entry = objectMapper.readValue(json, ShareEntry.class);

        if (entry.mode() == ClaimMode.ONCE && !codeService.releaseIfMatch(code, json)) {
            return null;                                    // another claimer won, or the code was reused
        }

        FileMetadata metadata = entry.file();
        if (userId != null){
            try {
                historyService.recordClaimed(userId, metadata);
            } catch (RuntimeException e){
                // the code is already used up: failing now would lose the file for the claimer
                log.warn("Could not record claimed file {} for user {}", metadata.objKey(), userId, e);
            }
        }
        return metadata;
    }

    public ClaimInfoResponse info(String code) {
        String json = codeService.peek(code);
        if (json == null) {
            throw new ClaimNotFoundException(code);
        }
        ShareEntry entry = objectMapper.readValue(json, ShareEntry.class);
        return new ClaimInfoResponse(entry.file().fileName(), entry.file().size(), entry.mode());
    }
}
