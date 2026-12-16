package com.naling.lightstream.controller;

import com.naling.lightstream.dto.HistoryItemResponse;
import com.naling.lightstream.service.FileStorageService;
import com.naling.lightstream.service.HistoryService;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import org.springframework.http.MediaType;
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
@SecurityRequirement(name = "bearerAuth")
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
    @ApiResponse(responseCode = "200", description = "The file itself",
            content = @Content(mediaType = MediaType.APPLICATION_OCTET_STREAM_VALUE, schema = @Schema(type = "string", format = "binary")))
    public ResponseEntity<StreamingResponseBody> download(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id){
        return FileResponse.attachment(fileStorageService, historyService.getOwnedFile(Long.valueOf(jwt.getSubject()), id));
    }
}
