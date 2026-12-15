package com.naling.lightstream.controller;

import com.naling.lightstream.dto.ClaimInfoResponse;
import com.naling.lightstream.exception.ClaimNotFoundException;
import com.naling.lightstream.exception.EmptyFileException;
import com.naling.lightstream.model.ClaimMode;
import com.naling.lightstream.model.FileMetadata;
import com.naling.lightstream.dto.ShareResponse;
import com.naling.lightstream.service.FileShareAndClaimService;
import com.naling.lightstream.service.FileStorageService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

@RestController
@RequestMapping("/api/v1/file")
public class FileShareAndClaimController {
    private final FileShareAndClaimService fileShareAndClaimService;
    private final FileStorageService fileStorageService;

    public FileShareAndClaimController(FileShareAndClaimService fileShareAndClaimService, FileStorageService fileStorageService){
        this.fileShareAndClaimService = fileShareAndClaimService;
        this.fileStorageService = fileStorageService;
    }

    @PostMapping("/share")
    @ResponseStatus(HttpStatus.CREATED)
    public ShareResponse share(@AuthenticationPrincipal Jwt jwt,
                               @RequestParam("file") MultipartFile file,
                               @RequestParam(value = "mode", defaultValue = "ONCE") ClaimMode mode){
        if (file.isEmpty()){
            throw new EmptyFileException();
        }
        Long userId = jwt == null ? null :Long.valueOf(jwt.getSubject());
        return fileShareAndClaimService.share(userId, file, mode);
    }

    @PostMapping("/claim/{code}")
    public ResponseEntity<StreamingResponseBody> claim(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        Long userId = jwt == null ? null : Long.valueOf(jwt.getSubject());
        FileMetadata metadata = fileShareAndClaimService.claim(userId, code);
        if(metadata == null){
            throw new ClaimNotFoundException(code);
        }
        return FileResponse.attachment(fileStorageService, metadata);
    }

    @GetMapping("/claim/{code}")
    public ClaimInfoResponse info(@PathVariable String code) {
        return fileShareAndClaimService.info(code);
    }


}
