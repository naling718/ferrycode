package com.naling.lightstream.controller;

import com.naling.lightstream.exception.ClaimNotFoundException;
import com.naling.lightstream.exception.EmptyFileException;
import com.naling.lightstream.model.FileMetadata;
import com.naling.lightstream.dto.ShareResponse;
import com.naling.lightstream.service.FileShareService;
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
public class FileShareController {
    private final FileShareService fileShareService;
    private final FileStorageService fileStorageService;

    public FileShareController(FileShareService fileShareService, FileStorageService fileStorageService){
        this.fileShareService = fileShareService;
        this.fileStorageService = fileStorageService;
    }

    @PostMapping("/share")
    @ResponseStatus(HttpStatus.CREATED)
    public ShareResponse share(@AuthenticationPrincipal Jwt jwt, @RequestParam("file") MultipartFile file){
        if (file.isEmpty()){
            throw new EmptyFileException();
        }
        Long userId = jwt == null ? null :Long.valueOf(jwt.getSubject());
        return new ShareResponse(fileShareService.share(userId, file));
    }

    @PostMapping("/claim/{code}")
    public ResponseEntity<StreamingResponseBody> claim(@PathVariable String code) {
        FileMetadata metadata = fileShareService.claim(code);
        if(metadata == null){
            throw new ClaimNotFoundException(code);
        }
        return FileResponse.attachment(fileStorageService, metadata);
    }


}
