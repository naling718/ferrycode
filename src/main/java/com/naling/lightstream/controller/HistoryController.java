package com.naling.lightstream.controller;

import com.naling.lightstream.dto.HistoryItemResponse;
import com.naling.lightstream.service.FileStorageService;
import com.naling.lightstream.service.HistoryService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.util.List;

@RestController
@RequestMapping("/api/v1/me/history")
public class HistoryController {
    private final HistoryService historyService;
    private final FileStorageService fileStorageService;

    public HistoryController(HistoryService historyService, FileStorageService fileStorageService) {
        this.historyService = historyService;
        this.fileStorageService = fileStorageService;
    }

    @GetMapping
    public List<HistoryItemResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return historyService.list(Long.valueOf(jwt.getSubject()));
    }

    @GetMapping("/{id}/file")
    public ResponseEntity<StreamingResponseBody> download(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id){
        return FileResponse.attachment(fileStorageService, historyService.getOwnedFile(Long.valueOf(jwt.getSubject()), id));
    }
}
