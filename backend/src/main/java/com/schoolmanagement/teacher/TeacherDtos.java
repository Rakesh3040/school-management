package com.schoolmanagement.teacher;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.time.LocalDate;

public final class TeacherDtos {
    private TeacherDtos() {}

    public record TeacherRequest(@NotBlank String employeeCode, @NotBlank String firstName, @NotBlank String lastName,
                                 @Email String email,
                                 @Pattern(regexp = "^$|^[0-9+\\- ]{7,15}$", message = "Invalid phone number") String phone,
                                 String qualification, LocalDate joiningDate, String department, String designation,
                                 String status) {}

    public record TeacherResponse(Long id, String employeeCode, String firstName, String lastName, String name, String email,
                                  String phone, String qualification, LocalDate joiningDate, String department,
                                  String designation, String status, boolean hasPhoto) {}

    public record TeacherSubjectRequest(@NotNull Long teacherId, @NotNull Long subjectId, @NotNull Long classId,
                                        @NotNull Long sectionId) {}
}
