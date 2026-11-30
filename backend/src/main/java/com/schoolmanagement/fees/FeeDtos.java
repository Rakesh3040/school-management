package com.schoolmanagement.fees;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public final class FeeDtos {
    private FeeDtos() {}

    public record StructureRequest(@NotNull Long academicYearId, @NotNull Long classId, @NotBlank String name,
                                   @NotNull @DecimalMin("0.01") BigDecimal amount, LocalDate dueDate) {}


    public record PaymentRequest(@NotNull @DecimalMin("0.01") BigDecimal amount, @NotBlank String paymentMode, String reference) {}
    public record PaymentResponse(Long id, String receiptNumber, BigDecimal amount, String paymentMode, String reference, LocalDateTime paidOn) {}

    public record Receipt(String receiptNumber, String schoolName, String studentName, String admissionNumber, String invoiceNumber,
                          String description, BigDecimal amount, String paymentMode, String reference, LocalDateTime paidOn,
                          BigDecimal invoiceTotal, BigDecimal invoicePaid, BigDecimal invoicePending) {}

    public record FeeSummary(BigDecimal total, BigDecimal paid, BigDecimal pending) {}
}
