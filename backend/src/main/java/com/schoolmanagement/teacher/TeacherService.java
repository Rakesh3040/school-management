package com.schoolmanagement.teacher;

import com.schoolmanagement.academic.AcademicRepositories.SchoolClassRepository;
import com.schoolmanagement.academic.AcademicRepositories.SectionRepository;
import com.schoolmanagement.academic.AcademicRepositories.SubjectRepository;
import com.schoolmanagement.academic.AcademicService;
import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.common.exception.ConflictException;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.file.PhotoStorageService;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.teacher.TeacherDtos.*;
import com.schoolmanagement.user.Role;
import com.schoolmanagement.user.UserAccountService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.security.access.AccessDeniedException;

import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
@Transactional
public class TeacherService {

    private final TeacherRepository teachers;
    private final TeacherSubjectRepository mappings;
    private final SchoolClassRepository classes;
    private final SectionRepository sections;
    private final SubjectRepository subjects;
    private final AcademicService academic;
    private final UserAccountService accounts;
    private final AuditService audit;
    private final PhotoStorageService photos;

    public TeacherService(TeacherRepository teachers, TeacherSubjectRepository mappings, SchoolClassRepository classes,
                          SectionRepository sections, SubjectRepository subjects, AcademicService academic,
                          UserAccountService accounts, AuditService audit, PhotoStorageService photos) {
        this.teachers = teachers;
        this.mappings = mappings;
        this.classes = classes;
        this.sections = sections;
        this.subjects = subjects;
        this.academic = academic;
        this.accounts = accounts;
        this.audit = audit;
        this.photos = photos;
    }

    @Transactional(readOnly = true)
    public Page<TeacherResponse> search(String search, String status, Pageable pageable) {
        String s = search == null ? "" : search.trim().toLowerCase();
        return teachers.search(CurrentUser.schoolId(), s, "%" + s + "%", status == null ? "" : status, pageable).map(TeacherService::toDto);
    }

    @Transactional(readOnly = true)
    public List<TeacherResponse> options() {
        return teachers.findActive(CurrentUser.schoolId()).stream().map(TeacherService::toDto).toList();
    }

    @Transactional(readOnly = true)
    public TeacherResponse get(Long id) {
        return toDto(find(id));
    }

    @Transactional(readOnly = true)
    public TeacherResponse myProfile() {
        Long id = CurrentUser.get().profileId();
        if (id == null) throw new AccessDeniedException("Teacher account has no linked profile");
        return toDto(find(id));
    }

    public PhotoStorageService.Photo photo(Long id) {
        Teacher teacher = find(id);
        var caller = CurrentUser.get();
        if (caller.role() != Role.ADMIN && (caller.role() != Role.TEACHER || !id.equals(caller.profileId()))) {
            throw new AccessDeniedException("Teacher photo is outside your access scope");
        }
        return photos.load(teacher.getProfilePhoto());
    }

    public void updatePhoto(Long id, MultipartFile file) {
        Teacher teacher = find(id);
        String oldKey = teacher.getProfilePhoto();
        String newKey = photos.store(file);
        teacher.setProfilePhoto(newKey);
        audit.logChange("PHOTO_UPDATE", "Teacher", id, new PhotoAudit(oldKey), new PhotoAudit(newKey));
    }

    public TeacherResponse create(TeacherRequest r) {
        Long sid = CurrentUser.schoolId();
        if (teachers.existsBySchoolIdAndEmployeeCode(sid, r.employeeCode().trim())) {
            throw new ConflictException("Employee code already exists: " + r.employeeCode());
        }
        Teacher t = new Teacher();
        t.setSchoolId(sid);
        apply(t, r);
        t = teachers.save(t);
        accounts.createFor(sid, Role.TEACHER, t.getId(), t.getEmployeeCode().toLowerCase(), t.getFirstName() + " " + t.getLastName(), t.getEmail());
        audit.logChange("CREATE", "Teacher", t.getId(), null, auditSnapshot(t));
        return toDto(t);
    }

    public TeacherResponse update(Long id, TeacherRequest r) {
        Teacher t = find(id);
        if (!t.getEmployeeCode().equals(r.employeeCode().trim()) && teachers.existsBySchoolIdAndEmployeeCode(t.getSchoolId(), r.employeeCode().trim())) {
            throw new ConflictException("Employee code already exists: " + r.employeeCode());
        }
        Map<String, Object> old = auditSnapshot(t);
        apply(t, r);
        accounts.syncProfile(Role.TEACHER, id, t.getFirstName() + " " + t.getLastName(), t.getEmail(), t.getStatus());
        audit.logChange("UPDATE", "Teacher", id, old, auditSnapshot(t));
        return toDto(t);
    }

    public void delete(Long id) {
        Teacher t = find(id);
        Map<String, Object> old = auditSnapshot(t);
        t.setDeleted(true);
        t.setStatus("INACTIVE");
        accounts.syncProfile(Role.TEACHER, id, t.getFirstName() + " " + t.getLastName(), t.getEmail(), "INACTIVE");
        audit.logChange("DELETE", "Teacher", id, old, auditSnapshot(t));
    }

    // ------------------------------------------------------------ teacher <-> subject/class/section mapping
    @Transactional(readOnly = true)
    public List<TeacherSubjectResponse> listMappings(Long teacherId) {
        return mappings.findDetailed(CurrentUser.schoolId(), teacherId);
    }

    @Transactional(readOnly = true)
    public Page<TeacherSubjectResponse> pageMappings(Long teacherId, Pageable pageable) {
        return mappings.findDetailedPaged(CurrentUser.schoolId(), teacherId, pageable);
    }

    public TeacherSubjectResponse addMapping(TeacherSubjectRequest r) {
        Long sid = CurrentUser.schoolId();
        find(r.teacherId());
        subjects.findByIdAndSchoolId(r.subjectId(), sid).orElseThrow(() -> new ResourceNotFoundException("Subject", r.subjectId()));
        classes.findByIdAndSchoolId(r.classId(), sid).orElseThrow(() -> new ResourceNotFoundException("Class", r.classId()));
        var section = sections.findByIdAndSchoolId(r.sectionId(), sid).orElseThrow(() -> new ResourceNotFoundException("Section", r.sectionId()));
        if (!section.getClassId().equals(r.classId())) {
            throw new BadRequestException("Section does not belong to the selected class");
        }
        TeacherSubject ts = new TeacherSubject();
        ts.setSchoolId(sid);
        ts.setTeacherId(r.teacherId());
        ts.setSubjectId(r.subjectId());
        ts.setClassId(r.classId());
        ts.setSectionId(r.sectionId());
        ts.setAcademicYearId(academic.currentYearId(sid));
        ts = mappings.save(ts);
        Long savedId = ts.getId();
        TeacherSubjectResponse response = mappings.findDetailed(sid, r.teacherId()).stream()
                .filter(x -> x.id().equals(savedId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Mapping", savedId));
        audit.logChange("CREATE", "TeacherSubject", ts.getId(), null, response);
        return response;
    }

    public void removeMapping(Long id) {
        TeacherSubject ts = mappings.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Mapping", id));
        TeacherSubjectResponse old = mappings.findDetailed(CurrentUser.schoolId(), ts.getTeacherId()).stream()
                .filter(x -> x.id().equals(id)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Mapping", id));
        mappings.delete(ts);
        audit.logChange("DELETE", "TeacherSubject", id, old, null);
    }

    public record Scope(List<ScopeItem> classSections, List<TeacherSubjectResponse> subjects) {}

    /** What the signed-in teacher may work with: taught + class-teacher sections, and subject assignments. */
    @Transactional(readOnly = true)
    public Scope myScope() {
        Long sid = CurrentUser.schoolId();
        Long tid = CurrentUser.get().profileId();
        java.util.LinkedHashSet<ScopeItem> all = new java.util.LinkedHashSet<>(mappings.taughtSections(sid, tid));
        all.addAll(mappings.classTeacherSections(sid, tid));
        List<ScopeItem> sorted = all.stream().sorted(java.util.Comparator.comparing(ScopeItem::className).thenComparing(ScopeItem::sectionName)).toList();
        return new Scope(sorted, mappings.findDetailed(sid, tid));
    }

    private Teacher find(Long id) {
        return teachers.findByIdAndSchoolIdAndDeletedFalse(id, CurrentUser.schoolId())
                .orElseThrow(() -> new ResourceNotFoundException("Teacher", id));
    }

    private void apply(Teacher t, TeacherRequest r) {
        t.setEmployeeCode(r.employeeCode().trim());
        t.setFirstName(r.firstName().trim());
        t.setLastName(r.lastName().trim());
        t.setEmail(r.email());
        t.setPhone(r.phone());
        t.setQualification(r.qualification());
        t.setJoiningDate(r.joiningDate());
        t.setDepartment(r.department());
        t.setDesignation(r.designation());
        t.setStatus(r.status() == null || r.status().isBlank() ? "ACTIVE" : r.status());
    }

    private Map<String, Object> auditSnapshot(Teacher t) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("employeeCode", t.getEmployeeCode());
        snapshot.put("name", t.getFirstName() + " " + t.getLastName());
        snapshot.put("email", t.getEmail());
        snapshot.put("phone", t.getPhone());
        snapshot.put("qualification", t.getQualification());
        snapshot.put("joiningDate", t.getJoiningDate());
        snapshot.put("department", t.getDepartment());
        snapshot.put("designation", t.getDesignation());
        snapshot.put("status", t.getStatus());
        snapshot.put("profilePhoto", t.getProfilePhoto());
        return snapshot;
    }

    private record PhotoAudit(String storageKey) {}

    static TeacherResponse toDto(Teacher t) {
        return new TeacherResponse(t.getId(), t.getEmployeeCode(), t.getFirstName(), t.getLastName(),
                t.getFirstName() + " " + t.getLastName(), t.getEmail(), t.getPhone(), t.getQualification(),
                t.getJoiningDate(), t.getDepartment(), t.getDesignation(), t.getStatus(), t.getProfilePhoto() != null);
    }
}
