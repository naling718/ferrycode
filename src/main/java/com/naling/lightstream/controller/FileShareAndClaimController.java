package com.naling.lightstream.controller;

import com.naling.lightstream.dto.ClaimInfoResponse;
import com.naling.lightstream.exception.ClaimNotFoundException;
import com.naling.lightstream.exception.EmptyFileException;
import com.naling.lightstream.model.ClaimMode;
import com.naling.lightstream.model.FileMetadata;
import com.naling.lightstream.dto.ShareResponse;
import com.naling.lightstream.service.FileShareAndClaimService;
import com.naling.lightstream.service.FileStorageService;
import com.naling.lightstream.service.UploadQuotaService;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.media.SchemaProperty;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.MediaType;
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
    private final UploadQuotaService uploadQuotaService;

    public FileShareAndClaimController(FileShareAndClaimService fileShareAndClaimService, FileStorageService fileStorageService,
                                       UploadQuotaService uploadQuotaService){
        this.fileShareAndClaimService = fileShareAndClaimService;
        this.fileStorageService = fileStorageService;
        this.uploadQuotaService = uploadQuotaService;
    }

    @PostMapping("/share")
    @ResponseStatus(HttpStatus.CREATED)
    // Documentation only: the OpenAPI spec cannot tell from @RequestParam that this is a multipart form.
    // Runtime behaviour is unchanged (a JSON body still gets the 400 from GlobalExceptionHandler).
    @io.swagger.v3.oas.annotations.parameters.RequestBody(required = true, content = @Content(
            mediaType = MediaType.MULTIPART_FORM_DATA_VALUE,
            schema = @Schema(type = "object", requiredProperties = {"file"}),
            schemaProperties = {
                    @SchemaProperty(name = "file", schema = @Schema(type = "string", format = "binary")),
                    @SchemaProperty(name = "mode", schema = @Schema(implementation = ClaimMode.class, defaultValue = "ONCE"))
            }))
    public ShareResponse share(@AuthenticationPrincipal Jwt jwt,
                               @Parameter(hidden = true) @RequestParam("file") MultipartFile file,
                               @Parameter(hidden = true) @RequestParam(value = "mode", defaultValue = "ONCE") ClaimMode mode,
                               HttpServletRequest request){
        if (file.isEmpty()){
            throw new EmptyFileException();
        }
        Long userId = jwt == null ? null :Long.valueOf(jwt.getSubject());
        // check before storing, count after: a share that fails does not use up the quota
        uploadQuotaService.checkRoom(userId, request.getRemoteAddr(), file.getSize());
        ShareResponse response = fileShareAndClaimService.share(userId, file, mode);
        uploadQuotaService.record(userId, request.getRemoteAddr(), file.getSize());
        return response;
    }

    @PostMapping("/claim/{code}")
    @ApiResponse(responseCode = "200", description = "The file itself",
            content = @Content(mediaType = MediaType.APPLICATION_OCTET_STREAM_VALUE, schema = @Schema(type = "string", format = "binary")))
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
