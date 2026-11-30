package com.schoolmanagement.fees;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "fee_invoices")
@Getter
@Setter
public class FeeInvoice extends TenantEntity {
    @Column(name = "invoice_number", nullable = false, length = 30)
    private String invoiceNumber;
    @Column(name = "student_id", nullable = false)
    private Long studentId;
    @Column(name = "fee_structure_id", nullable = false)
    private Long feeStructureId;
    private String description;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;
    @Column(name = "paid_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal paidAmount = BigDecimal.ZERO;
    @Column(name = "due_date")
    private LocalDate dueDate;
    @Column(nullable = false, length = 12)
    private String status = "PENDING";
}
