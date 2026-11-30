package com.schoolmanagement.attendance;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.List;

public final class AttendanceDtos {
    private AttendanceDtos() {}

    public record Entry(@NotNull Long studentId, @NotNull AttendanceStatus status, String remarks) {}

    public record MarkRequest(@NotNull Long classId, @NotNull Long sectionId, @NotNull LocalDate date,
                              @NotEmpty @Valid List<Entry> entries) {}

    public record RecordResponse(LocalDate date, String status, String remarks) {}

    public record Summary(long total, long present, long absent, long late, long halfDay, double percentage) {}

    public record StudentAttendance(Summary summary, List<RecordResponse> records) {}
}
