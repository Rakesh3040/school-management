package com.schoolmanagement.examination;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public final class ExamDtos {
    private ExamDtos() {}

    public record ExamRequest(@NotBlank String name, @NotNull Long academicYearId, @NotNull LocalDate startDate,
                              @NotNull LocalDate endDate, String status) {}
    public record ExamResponse(Long id, String name, Long academicYearId, LocalDate startDate, LocalDate endDate, String status) {}

    public record ScheduleRequest(@NotNull Long classId, @NotNull Long subjectId, @NotNull LocalDate examDate,
                                  LocalTime startTime, LocalTime endTime, @NotNull @Min(1) Integer maxMarks,
                                  @NotNull @Min(0) Integer passMarks) {}

    public record MarkEntry(@NotNull Long studentId, BigDecimal marksObtained, String remarks) {}
    public record SaveMarksRequest(@NotNull Long sectionId, boolean publish, @NotEmpty @Valid List<MarkEntry> entries) {}

    public record GradeDto(@NotBlank String gradeName, @NotNull BigDecimal minPercent, @NotNull BigDecimal maxPercent) {}
}
