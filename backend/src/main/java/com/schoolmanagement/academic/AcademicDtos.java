package com.schoolmanagement.academic;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public final class AcademicDtos {
    private AcademicDtos() {}

    /** Light item for dropdowns. parentId = academicYearId (class), classId (section/subject). */
    public record Option(Long id, String label, Long parentId) {}

    public record YearRequest(@NotBlank String name, @NotNull LocalDate startDate, @NotNull LocalDate endDate,
                              boolean currentYear) {}
    public record YearResponse(Long id, String name, LocalDate startDate, LocalDate endDate, boolean currentYear) {}

    public record ClassRequest(@NotNull Long academicYearId, @NotBlank String name, Integer displayOrder) {}
    public record ClassResponse(Long id, Long academicYearId, String academicYear, String name, int displayOrder) {}

    public record SectionRequest(@NotNull Long classId, @NotBlank String name, Long classTeacherId) {}
    public record SectionResponse(Long id, Long classId, String className, String name, Long classTeacherId, String classTeacherName) {}

    public record SubjectRequest(@NotBlank String subjectCode, @NotBlank String subjectName, String description,
                                 Long classId, String status) {}
    public record SubjectResponse(Long id, String subjectCode, String subjectName, String description,
                                  Long classId, String className, String status) {}
}
