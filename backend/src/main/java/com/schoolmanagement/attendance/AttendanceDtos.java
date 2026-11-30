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
                              @NotNull @Valid List<Entry> entries, boolean markAllPresent) {}

    public record RosterSummary(long total, long present, long absent, long late, long halfDay, long leave, long unmarked) {}
    public record RosterPage(List<AttendanceRow> content, int page, int size, long totalElements, int totalPages,
                             RosterSummary summary) {}

    public record RecordResponse(LocalDate date, String status, String remarks) {}

    public record Summary(long total, long present, long absent, long late, long halfDay, long leave, double percentage) {}

    public record StudentAttendance(Summary summary, List<RecordResponse> records) {}
}
