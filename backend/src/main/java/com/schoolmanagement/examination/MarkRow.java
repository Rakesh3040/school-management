package com.schoolmanagement.examination;

import java.math.BigDecimal;

public record MarkRow(Long studentId, String name, Integer rollNumber, BigDecimal marksObtained, String grade,
                      String remarks, String status) {}
