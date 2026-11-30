package com.schoolmanagement.student;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.time.LocalDate;
import java.util.List;

public final class StudentDtos {
    private StudentDtos() {}

    public record StudentRequest(
            @NotBlank String admissionNumber,
            @NotBlank String firstName,
            @NotBlank String lastName,
            LocalDate dateOfBirth,
            String gender,
            @Email String email,
            @Pattern(regexp = "^$|^[0-9+\\- ]{7,15}$", message = "Invalid phone number") String phone,
            LocalDate admissionDate,
            Long classId,
            Long sectionId,
            Integer rollNumber,
            String address,
            String city,
            String state,
            String postalCode,
            String status) {}

    public record StudentResponse(Long id, String studentCode, String admissionNumber, String firstName, String lastName,
                                  LocalDate dateOfBirth, String gender, String email, String phone, LocalDate admissionDate,
                                  Long classId, String className, Long sectionId, String sectionName, Integer rollNumber,
                                  String address, String city, String state, String postalCode, String status,
                                  boolean hasPhoto, List<ParentLink> parents) {}

    public record LinkParentRequest(@NotNull Long parentId, String relation) {}

    public record BulkError(int row, String message) {}

    public record BulkResult(int total, int valid, int invalid, int created, int failed, boolean dryRun,
                             List<BulkError> errors) {}
}
