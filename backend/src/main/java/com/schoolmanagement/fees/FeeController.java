package com.schoolmanagement.fees;

import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.common.web.PageHelper;
import com.schoolmanagement.fees.FeeDtos.*;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/fees")
public class FeeController {

    private static final Map<String, String> STRUCT_SORT = Map.of("name", "name", "amount", "amount", "dueDate", "dueDate");
    private static final Map<String, String> INVOICE_SORT = Map.of("dueDate", "dueDate", "status", "status", "invoiceNumber", "invoiceNumber");

    private final FeeService service;
    private final PageHelper pages;

    public FeeController(FeeService service, PageHelper pages) {
        this.service = service;
        this.pages = pages;
    }

    @GetMapping("/structures") @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<StructureResponse> structures(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size,
                                                      @RequestParam(required = false) String sort, @RequestParam(required = false) Long classId) {
        return PageResponse.from(service.structures(classId, pages.of(page, size, sort, STRUCT_SORT, "name")));
    }

    @PostMapping("/structures") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Map<String, Long>> createStructure(@Valid @RequestBody StructureRequest r) {
        return ApiResponse.ok(Map.of("id", service.createStructure(r)), "Fee structure created");
    }

    @PutMapping("/structures/{id}") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> updateStructure(@PathVariable Long id, @Valid @RequestBody StructureRequest r) {
        service.updateStructure(id, r);
        return ApiResponse.ok(null, "Fee structure updated");
    }

    @DeleteMapping("/structures/{id}") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> deleteStructure(@PathVariable Long id) {
        service.deleteStructure(id);
        return ApiResponse.ok(null, "Fee structure deleted");
    }

    @PostMapping("/structures/{id}/generate-invoices") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Map<String, Integer>> generate(@PathVariable Long id) {
        int n = service.generateInvoices(id);
        return ApiResponse.ok(Map.of("created", n), n + " invoices generated");
    }

    @GetMapping("/invoices")
    public PageResponse<InvoiceResponse> invoices(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size,
                                                  @RequestParam(required = false) String sort, @RequestParam(required = false) Long studentId,
                                                  @RequestParam(required = false) String status, @RequestParam(required = false) Long classId) {
        return PageResponse.from(service.invoices(studentId, status, classId, pages.of(page, size, sort, INVOICE_SORT, "dueDate")));
    }

    @GetMapping("/summary") @PreAuthorize("hasAnyRole('ADMIN','STUDENT','PARENT')")
    public FeeSummary summary(@RequestParam(required = false) Long studentId) { return service.summary(studentId); }

    @PostMapping("/invoices/{id}/payments") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<PaymentResponse> pay(@PathVariable Long id, @Valid @RequestBody PaymentRequest r) {
        return ApiResponse.ok(service.pay(id, r), "Payment recorded");
    }

    @GetMapping("/invoices/{id}/payments") @PreAuthorize("hasAnyRole('ADMIN','STUDENT','PARENT')")
    public List<PaymentResponse> history(@PathVariable Long id) { return service.history(id); }

    @GetMapping("/receipts/{paymentId}") @PreAuthorize("hasAnyRole('ADMIN','STUDENT','PARENT')")
    public Receipt receipt(@PathVariable Long paymentId) { return service.receipt(paymentId); }
}
