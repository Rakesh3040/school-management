package com.schoolmanagement.fees;

import java.math.BigDecimal;
import java.time.LocalDate;

public record StructureResponse(Long id, Long academicYearId, Long classId, String className, String name,
                                BigDecimal amount, LocalDate dueDate) {}
