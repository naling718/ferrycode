package com.naling.ferrycode;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class FerrycodeApplication {

	public static void main(String[] args) {
		SpringApplication.run(FerrycodeApplication.class, args);
	}

}
