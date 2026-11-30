package com.schoolmanagement.fees;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public final class FeeRepositories {
    private FeeRepositories() {}

    public interface FeeStructureRepository extends JpaRepository<FeeStructure, Long> {
        Optional<FeeStructure> findByIdAndSchoolId(Long id, Long schoolId);

        @Query(value = """
                select new com.schoolmanagement.fees.StructureResponse(f.id, f.academicYearId, f.classId, c.name, f.name, f.amount, f.dueDate)
                from FeeStructure f join com.schoolmanagement.academic.SchoolClass c on c.id = f.classId
                where f.schoolId = :sid and (:classId is null or f.classId = :classId)
                """,
                countQuery = "select count(f) from FeeStructure f where f.schoolId = :sid and (:classId is null or f.classId = :classId)")
        Page<StructureResponse> search(@Param("sid") Long schoolId, @Param("classId") Long classId, Pageable p);
    }

    public interface FeeInvoiceRepository extends JpaRepository<FeeInvoice, Long> {
        Optional<FeeInvoice> findByIdAndSchoolId(Long id, Long schoolId);

        @Lock(LockModeType.PESSIMISTIC_WRITE)
        @Query("select i from FeeInvoice i where i.id = :id and i.schoolId = :sid")
        Optional<FeeInvoice> findForUpdate(@Param("id") Long id, @Param("sid") Long schoolId);

        String SELECT = """
                select new com.schoolmanagement.fees.InvoiceResponse(i.id, i.invoiceNumber, i.studentId,
                       concat(s.firstName, ' ', s.lastName), i.description, i.amount, i.paidAmount, (i.amount - i.paidAmount), i.dueDate, i.status)
                from FeeInvoice i join com.schoolmanagement.student.Student s on s.id = i.studentId
                """;

        @Query(value = SELECT + """
                where i.schoolId = :sid and (:studentId is null or i.studentId = :studentId)
                  and (:status = '' or i.status = :status) and (:classId is null or s.classId = :classId)
                """,
                countQuery = """
                select count(i) from FeeInvoice i join com.schoolmanagement.student.Student s on s.id = i.studentId
                where i.schoolId = :sid and (:studentId is null or i.studentId = :studentId)
                  and (:status = '' or i.status = :status) and (:classId is null or s.classId = :classId)
                """)
        Page<InvoiceResponse> search(@Param("sid") Long schoolId, @Param("studentId") Long studentId,
                                     @Param("status") String status, @Param("classId") Long classId, Pageable p);

        @Query("select coalesce(sum(i.amount), 0), coalesce(sum(i.paidAmount), 0) from FeeInvoice i where i.studentId = :studentId")
        List<Object[]> totalsForStudent(@Param("studentId") Long studentId);
    }

    public interface FeePaymentRepository extends JpaRepository<FeePayment, Long> {
        List<FeePayment> findByInvoiceIdOrderByPaidOnDesc(Long invoiceId);
        long countByInvoiceId(Long invoiceId);
        Optional<FeePayment> findByIdAndSchoolId(Long id, Long schoolId);
    }
}
