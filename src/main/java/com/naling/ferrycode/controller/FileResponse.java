package com.naling.ferrycode.controller;

import com.naling.ferrycode.model.FileMetadata;
import com.naling.ferrycode.service.FileStorageService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;

// make a utility class, like Math
final class FileResponse {

    private FileResponse(){
    }

    // StreamingResponseBody writes bit by bit
    static ResponseEntity<StreamingResponseBody> attachment(FileStorageService fileStorageService, FileMetadata metadata){
        StreamingResponseBody body = outputStream -> {
            try (InputStream in = fileStorageService.download(metadata.objKey())){ // opens an InputStream from rustfs
                in.transferTo(outputStream); // copies from one pipe to the other
            }
        };

        // The file name header
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(metadata.fileName(), StandardCharsets.UTF_8)
                .build();

        // the full response
        return ResponseEntity.ok()  // status 200 OK
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString()) // "save as notes.txt"
                .contentType(MediaType.parseMediaType(metadata.contentType())) // e.g. text/plain, image/png
                .contentLength(metadata.size())
                .body(body);
    }

}
