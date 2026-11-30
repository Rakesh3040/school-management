package com.schoolmanagement.student;

import com.schoolmanagement.academic.AcademicRepositories.SchoolClassRepository;
import com.schoolmanagement.academic.AcademicRepositories.SectionRepository;
import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.common.exception.ConflictException;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.parent.ParentRepository;
import com.schoolmanagement.security.AccessGuard;
import com.schoolmanagement.security.AuthUser;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.student.StudentDtos.*;
import com.schoolmanagement.user.Role;
import com.schoolmanagement.user.UserAccountService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class StudentService {

    private final StudentRepository students;
    private final StudentParentRepository links;
    private final ParentRepository parents;
    private final SchoolClassRepository classes;
    private final SectionRepository sections;
    private final AccessGuard guard;
    private final UserAccountService accounts;
    private final AuditService audit;

    public StudentService(StudentRepository students, StudentParentRepository links, ParentRepository parents,
                          SchoolClassRepository classes, SectionRepository sections, AccessGuard guard,
                          UserAccountService accounts, AuditService audit) {
        this.students = students;
        this.links = links;
        this.parents = parents;
        this.classes = classes;
        this.sections = sections;
        this.guard = guard;
        this.accounts = accounts;
        this.audit = audit;
    }

    /** Search is scoped by the caller's role inside the query itself. */
    @Transactional(readOnly = true)
    public Page<StudentListResponse> search(String search, Long classId, Long sectionId, String status, Pageable pageable) {
        AuthUser u = CurrentUser.get();
        String s = search == null ? "" : search.trim().toLowerCase();
        long profile = u.profileId() == null ? -1L : u.profileId();
        return students.search(u.schoolId(), s, "%" + s + "%", classId, sectionId, status == null ? "" : status,
                u.role().name(), profile, pageable);
    }

    @Transactional(readOnly = true)
    public StudentResponse get(Long id) {
        return toDto(guard.loadStudent(id));
    }

    public StudentResponse create(StudentRequest r) {
        Long sid = CurrentUser.schoolId();
        String adm = r.admissionNumber().trim();
        if (students.existsBySchoolIdAndAdmissionNumber(sid, adm)) {
            throw new ConflictException("Admission number already exists: " + adm);
        }
        validateClassSection(sid, r.classId(), r.sectionId());
        Student s = new Student();
        s.setSchoolId(sid);
        s.setStudentCode("STU-" + adm);
        apply(s, r);
        s = students.save(s);
        accounts.createFor(sid, Role.STUDENT, s.getId(), adm.toLowerCase(), s.fullName(), s.getEmail());
        audit.log("CREATE", "Student", s.getId(), null, adm);
        return toDto(s);
    }

    public StudentResponse update(Long id, StudentRequest r) {
        Student s = students.findByIdAndSchoolIdAndDeletedFalse(id, CurrentUser.schoolId())
                .orElseThrow(() -> new ResourceNotFoundException("Student", id));
        String adm = r.admissionNumber().trim();
        if (!s.getAdmissionNumber().equals(adm) && students.existsBySchoolIdAndAdmissionNumber(s.getSchoolId(), adm)) {
            throw new ConflictException("Admission number already exists: " + adm);
        }
        validateClassSection(s.getSchoolId(), r.classId(), r.sectionId());
        String old = s.getFirstName() + " " + s.getLastName() + " class=" + s.getClassId() + " section=" + s.getSectionId();
        apply(s, r);
        accounts.syncProfile(Role.STUDENT, id, s.fullName(), s.getEmail(), s.getStatus());
        audit.log("UPDATE", "Student", id, old, s.fullName() + " class=" + s.getClassId() + " section=" + s.getSectionId());
        return toDto(s);
    }

    /** Soft delete: attendance and marks history must survive. */
    public void delete(Long id) {
        Student s = students.findByIdAndSchoolIdAndDeletedFalse(id, CurrentUser.schoolId())
                .orElseThrow(() -> new ResourceNotFoundException("Student", id));
        s.setDeleted(true);
        s.setStatus("INACTIVE");
        accounts.syncProfile(Role.STUDENT, id, s.fullName(), s.getEmail(), "INACTIVE");
        audit.log("DELETE", "Student", id, s.getAdmissionNumber(), null);
    }

    public void linkParent(Long studentId, LinkParentRequest r) {
        Long sid = CurrentUser.schoolId();
        students.findByIdAndSchoolIdAndDeletedFalse(studentId, sid).orElseThrow(() -> new ResourceNotFoundException("Student", studentId));
        parents.findByIdAndSchoolIdAndDeletedFalse(r.parentId(), sid).orElseThrow(() -> new ResourceNotFoundException("Parent", r.parentId()));
        if (links.existsByStudentIdAndParentId(studentId, r.parentId())) {
            throw new ConflictException("Parent is already linked to this student");
        }
        links.save(new StudentParent(studentId, r.parentId(), r.relation() == null || r.relation().isBlank() ? "GUARDIAN" : r.relation()));
        audit.log("UPDATE", "Student", studentId, null, "linked parent " + r.parentId());
    }

    public void unlinkParent(Long studentId, Long parentId) {
        students.findByIdAndSchoolIdAndDeletedFalse(studentId, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Student", studentId));
        links.unlink(studentId, parentId);
        audit.log("UPDATE", "Student", studentId, null, "unlinked parent " + parentId);
    }

    /** Creates the login for a student that was bulk-imported without one. */
    public void createAccount(Long studentId) {
        Student s = students.findByIdAndSchoolIdAndDeletedFalse(studentId, CurrentUser.schoolId())
                .orElseThrow(() -> new ResourceNotFoundException("Student", studentId));
        accounts.createFor(s.getSchoolId(), Role.STUDENT, s.getId(), s.getAdmissionNumber().toLowerCase(), s.fullName(), s.getEmail());
        audit.log("CREATE", "UserAccount", studentId, null, s.getAdmissionNumber());
    }

    private void validateClassSection(Long sid, Long classId, Long sectionId) {
        if (sectionId != null && classId == null) {
            throw new BadRequestException("Select a class before choosing a section");
        }
        if (classId != null) {
            classes.findByIdAndSchoolId(classId, sid).orElseThrow(() -> new BadRequestException("Invalid class"));
        }
        if (sectionId != null) {
            var sec = sections.findByIdAndSchoolId(sectionId, sid).orElseThrow(() -> new BadRequestException("Invalid section"));
            if (!sec.getClassId().equals(classId)) {
                throw new BadRequestException("Section does not belong to the selected class");
            }
        }
    }

    private void apply(Student s, StudentRequest r) {
        s.setAdmissionNumber(r.admissionNumber().trim());
        s.setFirstName(r.firstName().trim());
        s.setLastName(r.lastName().trim());
        s.setDateOfBirth(r.dateOfBirth());
        s.setGender(r.gender());
        s.setEmail(r.email());
        s.setPhone(r.phone());
        s.setAdmissionDate(r.admissionDate());
        s.setClassId(r.classId());
        s.setSectionId(r.sectionId());
        s.setRollNumber(r.rollNumber());
        s.setAddress(r.address());
        s.setCity(r.city());
        s.setState(r.state());
        s.setPostalCode(r.postalCode());
        s.setStatus(r.status() == null || r.status().isBlank() ? "ACTIVE" : r.status());
    }

    private StudentResponse toDto(Student s) {
        Long sid = s.getSchoolId();
        String className = s.getClassId() == null ? null : classes.findByIdAndSchoolId(s.getClassId(), sid).map(c -> c.getName()).orElse(null);
        String sectionName = s.getSectionId() == null ? null : sections.findByIdAndSchoolId(s.getSectionId(), sid).map(x -> x.getName()).orElse(null);
        return new StudentResponse(s.getId(), s.getStudentCode(), s.getAdmissionNumber(), s.getFirstName(), s.getLastName(),
                s.getDateOfBirth(), s.getGender(), s.getEmail(), s.getPhone(), s.getAdmissionDate(), s.getClassId(), className,
                s.getSectionId(), sectionName, s.getRollNumber(), s.getAddress(), s.getCity(), s.getState(), s.getPostalCode(),
                s.getStatus(), links.findParentLinks(s.getId()));
    }
}
