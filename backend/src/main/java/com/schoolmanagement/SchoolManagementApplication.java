package com.schoolmanagement;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.scheduling.annotation.EnableAsync;

import com.schoolmanagement.config.AppProperties;

@SpringBootApplication
@EnableAsync
@EnableCaching
@EnableConfigurationProperties(AppProperties.class)
@EnableJpaRepositories(
	    basePackages = "com.schoolmanagement",
	    considerNestedRepositories = true
	)
public class SchoolManagementApplication {
    public static void main(String[] args) {
        SpringApplication.run(SchoolManagementApplication.class, args);
    }
}
