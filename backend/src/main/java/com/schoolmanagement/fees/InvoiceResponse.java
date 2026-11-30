package com.schoolmanagement.fees;

import java.math.BigDecimal;
import java.time.LocalDate;

public record InvoiceResponse(Long id, String invoiceNumber, Long studentId, String studentName, String description,
                              BigDecimal amount, BigDecimal paidAmount, BigDecimal pending, LocalDate dueDate, String status) {}
