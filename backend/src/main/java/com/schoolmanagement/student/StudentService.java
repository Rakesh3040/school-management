package com.schoolmanagement.student;

import com.schoolmanagement.academic.AcademicRepositories.SchoolClassRepository;
import com.schoolmanagement.academic.AcademicRepositories.SectionRepository;
import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.common.exception.ConflictException;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.file.PhotoStorageService;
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
import org.springframework.web.multipart.MultipartFile;

import java.util.LinkedHashMap;
import java.util.Map;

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
    private final PhotoStorageService photos;

    public StudentService(StudentRepository students, StudentParentRepository links, ParentRepository parents,
                          SchoolClassRepository classes, SectionRepository sections, AccessGuard guard,
                          UserAccountService accounts, AuditService audit, PhotoStorageService photos) {
        this.students = students;
        this.links = links;
        this.parents = parents;
        this.classes = classes;
        this.sections = sections;
        this.guard = guard;
        this.accounts = accounts;
        this.audit = audit;
        this.photos = photos;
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

    public PhotoStorageService.Photo photo(Long id) {
        return photos.load(guard.loadStudent(id).getProfilePhoto());
    }

    public void updatePhoto(Long id, MultipartFile file) {
        Student s = students.findByIdAndSchoolIdAndDeletedFalse(id, CurrentUser.schoolId())
                .orElseThrow(() -> new ResourceNotFoundException("Student", id));
        String oldKey = s.getProfilePhoto();
        String newKey = photos.store(file);
        s.setProfilePhoto(newKey);
        audit.logChange("PHOTO_UPDATE", "Student", id, new PhotoAudit(oldKey), new PhotoAudit(newKey));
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
        audit.logChange("CREATE", "Student", s.getId(), null, auditSnapshot(s));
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
        Map<String, Object> old = auditSnapshot(s);
        apply(s, r);
        accounts.syncProfile(Role.STUDENT, id, s.fullName(), s.getEmail(), s.getStatus());
        audit.logChange("UPDATE", "Student", id, old, auditSnapshot(s));
        return toDto(s);
    }

    /** Soft delete: attendance and marks history must survive. */
    public void delete(Long id) {
        Student s = students.findByIdAndSchoolIdAndDeletedFalse(id, CurrentUser.schoolId())
                .orElseThrow(() -> new ResourceNotFoundException("Student", id));
        Map<String, Object> old = auditSnapshot(s);
        s.setDeleted(true);
        s.setStatus("INACTIVE");
        accounts.syncProfile(Role.STUDENT, id, s.fullName(), s.getEmail(), "INACTIVE");
        audit.logChange("DELETE", "Student", id, old, auditSnapshot(s));
    }

    public void linkParent(Long studentId, LinkParentRequest r) {
        Long sid = CurrentUser.schoolId();
        students.findByIdAndSchoolIdAndDeletedFalse(studentId, sid).orElseThrow(() -> new ResourceNotFoundException("Student", studentId));
        parents.findByIdAndSchoolIdAndDeletedFalse(r.parentId(), sid).orElseThrow(() -> new ResourceNotFoundException("Parent", r.parentId()));
        if (links.existsByStudentIdAndParentId(studentId, r.parentId())) {
            throw new ConflictException("Parent is already linked to this student");
        }
        String relation = r.relation() == null || r.relation().isBlank() ? "GUARDIAN" : r.relation();
        links.save(new StudentParent(studentId, r.parentId(), relation));
        audit.logChange("UPDATE", "StudentParent", studentId, null, new ParentLinkSnapshot(r.parentId(), relation));
    }

    public void unlinkParent(Long studentId, Long parentId) {
        students.findByIdAndSchoolIdAndDeletedFalse(studentId, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Student", studentId));
        links.unlink(studentId, parentId);
        audit.logChange("UPDATE", "StudentParent", studentId, new ParentLinkSnapshot(parentId, null), null);
    }

    /** Creates the login for a student that was bulk-imported without one. */
    public void createAccount(Long studentId) {
        Student s = students.findByIdAndSchoolIdAndDeletedFalse(studentId, CurrentUser.schoolId())
                .orElseThrow(() -> new ResourceNotFoundException("Student", studentId));
        accounts.createFor(s.getSchoolId(), Role.STUDENT, s.getId(), s.getAdmissionNumber().toLowerCase(), s.fullName(), s.getEmail());
        audit.logChange("CREATE", "UserAccount", studentId, null,
                new StudentAccountSnapshot(Role.STUDENT.name(), s.getId(), s.getAdmissionNumber().toLowerCase(), s.fullName(), s.getEmail()));
    }

    private record ParentLinkSnapshot(Long parentId, String relation) {}
    private record StudentAccountSnapshot(String role, Long profileId, String username, String fullName, String email) {}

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

    private Map<String, Object> auditSnapshot(Student s) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("admissionNumber", s.getAdmissionNumber());
        snapshot.put("name", s.fullName());
        snapshot.put("dateOfBirth", s.getDateOfBirth());
        snapshot.put("gender", s.getGender());
        snapshot.put("email", s.getEmail());
        snapshot.put("phone", s.getPhone());
        snapshot.put("admissionDate", s.getAdmissionDate());
        snapshot.put("classId", s.getClassId());
        snapshot.put("sectionId", s.getSectionId());
        snapshot.put("rollNumber", s.getRollNumber());
        snapshot.put("address", s.getAddress());
        snapshot.put("city", s.getCity());
        snapshot.put("state", s.getState());
        snapshot.put("postalCode", s.getPostalCode());
        snapshot.put("status", s.getStatus());
        snapshot.put("profilePhoto", s.getProfilePhoto());
        return snapshot;
    }

    private record PhotoAudit(String storageKey) {}

    private StudentResponse toDto(Student s) {
        Long sid = s.getSchoolId();
        String className = s.getClassId() == null ? null : classes.findByIdAndSchoolId(s.getClassId(), sid).map(c -> c.getName()).orElse(null);
        String sectionName = s.getSectionId() == null ? null : sections.findByIdAndSchoolId(s.getSectionId(), sid).map(x -> x.getName()).orElse(null);
        return new StudentResponse(s.getId(), s.getStudentCode(), s.getAdmissionNumber(), s.getFirstName(), s.getLastName(),
                s.getDateOfBirth(), s.getGender(), s.getEmail(), s.getPhone(), s.getAdmissionDate(), s.getClassId(), className,
                s.getSectionId(), sectionName, s.getRollNumber(), s.getAddress(), s.getCity(), s.getState(), s.getPostalCode(),
                s.getStatus(), s.getProfilePhoto() != null, links.findParentLinks(s.getId()));
    }
}
