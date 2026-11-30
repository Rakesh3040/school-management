package com.schoolmanagement.fees;

import com.schoolmanagement.academic.AcademicRepositories.SchoolClassRepository;
import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.fees.FeeDtos.*;
import com.schoolmanagement.fees.FeeRepositories.*;
import com.schoolmanagement.notification.NotificationPublisher;
import com.schoolmanagement.notification.NotificationType;
import com.schoolmanagement.security.AccessGuard;
import com.schoolmanagement.security.AuthUser;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.student.Student;
import com.schoolmanagement.user.Role;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional
public class FeeService {

    private final FeeStructureRepository structures;
    private final FeeInvoiceRepository invoices;
    private final FeePaymentRepository payments;
    private final SchoolClassRepository classes;
    private final com.schoolmanagement.student.StudentRepository students;
    private final AccessGuard guard;
    private final AuditService audit;
    private final NotificationPublisher notifier;
    private final JdbcTemplate jdbc;

    public FeeService(FeeStructureRepository structures, FeeInvoiceRepository invoices, FeePaymentRepository payments,
                      SchoolClassRepository classes, com.schoolmanagement.student.StudentRepository students, AccessGuard guard,
                      AuditService audit, NotificationPublisher notifier, JdbcTemplate jdbc) {
        this.structures = structures;
        this.invoices = invoices;
        this.payments = payments;
        this.classes = classes;
        this.students = students;
        this.guard = guard;
        this.audit = audit;
        this.notifier = notifier;
        this.jdbc = jdbc;
    }

    // ------------------------------------------------------------ fee structure (admin)
    @Transactional(readOnly = true)
    public Page<StructureResponse> structures(Long classId, Pageable p) {
        return structures.search(CurrentUser.schoolId(), classId, p);
    }

    public Long createStructure(StructureRequest r) {
        Long sid = CurrentUser.schoolId();
        classes.findByIdAndSchoolId(r.classId(), sid).orElseThrow(() -> new BadRequestException("Invalid class"));
        FeeStructure f = new FeeStructure();
        f.setSchoolId(sid);
        apply(f, r);
        f = structures.save(f);
        audit.logChange("CREATE", "FeeStructure", f.getId(), null, snapshot(f));
        return f.getId();
    }

    public void updateStructure(Long id, StructureRequest r) {
        FeeStructure f = structures.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Fee structure", id));
        FeeStructureSnapshot old = snapshot(f);
        apply(f, r);
        audit.logChange("UPDATE", "FeeStructure", id, old, snapshot(f));
    }

    public void deleteStructure(Long id) {
        FeeStructure f = structures.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Fee structure", id));
        FeeStructureSnapshot old = snapshot(f);
        structures.delete(f);
        audit.logChange("DELETE", "FeeStructure", id, old, null);
    }

    /** One INSERT ... SELECT creates an invoice for every active student of the class that has none yet. */
    public int generateInvoices(Long structureId) {
        Long sid = CurrentUser.schoolId();
        FeeStructure f = structures.findByIdAndSchoolId(structureId, sid).orElseThrow(() -> new ResourceNotFoundException("Fee structure", structureId));
        LocalDateTime now = LocalDateTime.now();
        int created = jdbc.update("""
                insert into fee_invoices (school_id, invoice_number, student_id, fee_structure_id, description, amount, paid_amount,
                                          due_date, status, created_at, updated_at)
                select ?, concat('INV-', ?, '-', s.id), s.id, ?, ?, ?, 0, ?, 'PENDING', ?, ?
                from students s
                where s.school_id = ? and s.class_id = ? and s.deleted = false and s.status = 'ACTIVE'
                  and not exists (select 1 from fee_invoices i where i.student_id = s.id and i.fee_structure_id = ?)
                """, sid, structureId, structureId, f.getName(), f.getAmount(), f.getDueDate(), now, now, sid, f.getClassId(), structureId);
        audit.logChange("GENERATE", "FeeInvoice", structureId, null,
                new GeneratedInvoicesSnapshot(structureId, f.getClassId(), f.getName(), f.getAmount(), created));
        return created;
    }

    // ------------------------------------------------------------ invoices
    /** Admin: filter freely. Student/parent: only their own / their child's invoices. */
    @Transactional(readOnly = true)
    public Page<InvoiceResponse> invoices(Long studentId, String status, Long classId, Pageable p) {
        AuthUser u = CurrentUser.get();
        String st = status == null ? "" : status;
        if (u.role() == Role.STUDENT || u.role() == Role.PARENT) {
            Long id = guard.resolveStudentId(studentId);
            guard.loadStudent(id);
            return invoices.search(u.schoolId(), id, st, null, p);
        }
        if (u.role() != Role.ADMIN) throw new org.springframework.security.access.AccessDeniedException("Fees are not available to your role");
        return invoices.search(u.schoolId(), studentId, st, classId, p);
    }

    @Transactional(readOnly = true)
    public FeeSummary summary(Long studentId) {
        Long id = guard.resolveStudentId(studentId);
        guard.loadStudent(id);
        Object[] row = invoices.totalsForStudent(id).get(0);
        BigDecimal total = new BigDecimal(String.valueOf(row[0])), paid = new BigDecimal(String.valueOf(row[1]));
        return new FeeSummary(total, paid, total.subtract(paid));
    }

    /** Pessimistic lock on the invoice so two cashiers cannot over-collect the same invoice. */
    public PaymentResponse pay(Long invoiceId, PaymentRequest r) {
        AuthUser u = CurrentUser.get();
        FeeInvoice inv = invoices.findForUpdate(invoiceId, u.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Invoice", invoiceId));
        BigDecimal pending = inv.getAmount().subtract(inv.getPaidAmount());
        if (pending.signum() <= 0) throw new BadRequestException("This invoice is already paid");
        if (r.amount().compareTo(pending) > 0) throw new BadRequestException("Amount exceeds the pending balance of " + pending);

        FeePayment p = new FeePayment();
        p.setSchoolId(u.schoolId());
        p.setInvoiceId(invoiceId);
        p.setReceiptNumber("RCT-" + invoiceId + "-" + (payments.countByInvoiceId(invoiceId) + 1));
        p.setAmount(r.amount());
        p.setPaymentMode(r.paymentMode());
        p.setReference(r.reference());
        p.setPaidOn(LocalDateTime.now());
        p.setReceivedBy(u.id());
        p = payments.save(p);

        FeeInvoiceSnapshot old = new FeeInvoiceSnapshot(inv.getAmount(), inv.getPaidAmount(), inv.getStatus());
        inv.setPaidAmount(inv.getPaidAmount().add(r.amount()));
        inv.setStatus(inv.getPaidAmount().compareTo(inv.getAmount()) >= 0 ? "PAID" : "PARTIAL");
        audit.logChange("PAYMENT", "FeeInvoice", invoiceId, old,
                new FeeInvoiceSnapshot(inv.getAmount(), inv.getPaidAmount(), inv.getStatus()));
        notifier.toParentsOnly(u.schoolId(), List.of(inv.getStudentId()), "Fee payment received",
                "Payment of " + r.amount() + " received (receipt " + p.getReceiptNumber() + ").", NotificationType.FEE);
        return toDto(p);
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> history(Long invoiceId) {
        FeeInvoice inv = invoices.findByIdAndSchoolId(invoiceId, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Invoice", invoiceId));
        guard.loadStudent(inv.getStudentId());
        return payments.findByInvoiceIdOrderByPaidOnDesc(invoiceId).stream().map(FeeService::toDto).toList();
    }

    @Transactional(readOnly = true)
    public Receipt receipt(Long paymentId) {
        Long sid = CurrentUser.schoolId();
        FeePayment p = payments.findByIdAndSchoolId(paymentId, sid).orElseThrow(() -> new ResourceNotFoundException("Receipt", paymentId));
        FeeInvoice inv = invoices.findByIdAndSchoolId(p.getInvoiceId(), sid).orElseThrow();
        Student s = guard.loadStudent(inv.getStudentId());
        String school = jdbc.queryForObject("select name from schools where id = ?", String.class, sid);
        return new Receipt(p.getReceiptNumber(), school, s.fullName(), s.getAdmissionNumber(), inv.getInvoiceNumber(), inv.getDescription(),
                p.getAmount(), p.getPaymentMode(), p.getReference(), p.getPaidOn(), inv.getAmount(), inv.getPaidAmount(),
                inv.getAmount().subtract(inv.getPaidAmount()));
    }

    private void apply(FeeStructure f, StructureRequest r) {
        f.setAcademicYearId(r.academicYearId());
        f.setClassId(r.classId());
        f.setName(r.name().trim());
        f.setAmount(r.amount());
        f.setDueDate(r.dueDate());
    }

    private static FeeStructureSnapshot snapshot(FeeStructure f) {
        return new FeeStructureSnapshot(f.getAcademicYearId(), f.getClassId(), f.getName(), f.getAmount(), f.getDueDate());
    }

    private record FeeStructureSnapshot(Long academicYearId, Long classId, String name, BigDecimal amount,
                                        java.time.LocalDate dueDate) {}
    private record GeneratedInvoicesSnapshot(Long feeStructureId, Long classId, String name, BigDecimal amount,
                                             int invoiceCount) {}
    private record FeeInvoiceSnapshot(BigDecimal amount, BigDecimal paidAmount, String status) {}

    private static PaymentResponse toDto(FeePayment p) {
        return new PaymentResponse(p.getId(), p.getReceiptNumber(), p.getAmount(), p.getPaymentMode(), p.getReference(), p.getPaidOn());
    }
}
