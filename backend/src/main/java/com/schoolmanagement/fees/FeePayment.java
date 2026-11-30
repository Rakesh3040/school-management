package com.schoolmanagement.fees;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** A payment row is also the receipt (receipt_number is unique per school). */
@Entity
@Table(name = "fee_payments")
@Getter
@Setter
public class FeePayment extends TenantEntity {
    @Column(name = "invoice_id", nullable = false)
    private Long invoiceId;
    @Column(name = "receipt_number", nullable = false, length = 30)
    private String receiptNumber;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;
    @Column(name = "payment_mode", nullable = false, length = 20)
    private String paymentMode;
    private String reference;
    @Column(name = "paid_on", nullable = false)
    private LocalDateTime paidOn;
    @Column(name = "received_by")
    private Long receivedBy;
}
