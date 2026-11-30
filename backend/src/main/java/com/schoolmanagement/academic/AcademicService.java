package com.schoolmanagement.academic;

import com.schoolmanagement.academic.AcademicDtos.*;
import com.schoolmanagement.academic.AcademicRepositories.*;
import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.ConflictException;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.teacher.Teacher;
import com.schoolmanagement.teacher.TeacherRepository;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

/** Reference data (years, classes, sections, subjects). Option lists are cached per school. */
@Service
@Transactional
public class AcademicService {

    private static final String[] CACHES = {"yearOptions", "classOptions", "sectionOptions", "subjectOptions"};

    private final AcademicYearRepository years;
    private final SchoolClassRepository classes;
    private final SectionRepository sections;
    private final SubjectRepository subjects;
    private final AuditService audit;
    private final TeacherRepository teachers;

    public AcademicService(AcademicYearRepository years, SchoolClassRepository classes, SectionRepository sections,
                           SubjectRepository subjects, AuditService audit, TeacherRepository teachers) {
        this.teachers = teachers;
        this.years = years;
        this.classes = classes;
        this.sections = sections;
        this.subjects = subjects;
        this.audit = audit;
    }

    // ------------------------------------------------------------ options (cached)
    @Cacheable(cacheNames = "yearOptions", key = "#schoolId")
    @Transactional(readOnly = true)
    public List<Option> yearOptions(Long schoolId) {
        return years.findBySchoolIdOrderByStartDateDesc(schoolId).stream()
                .map(y -> new Option(y.getId(), y.getName() + (y.isCurrentYear() ? " (current)" : ""), null)).toList();
    }

    @Cacheable(cacheNames = "classOptions", key = "#schoolId")
    @Transactional(readOnly = true)
    public List<Option> classOptions(Long schoolId) {
        return classes.findBySchoolIdOrderByDisplayOrderAscNameAsc(schoolId).stream()
                .map(c -> new Option(c.getId(), c.getName(), c.getAcademicYearId())).toList();
    }

    @Cacheable(cacheNames = "sectionOptions", key = "#schoolId")
    @Transactional(readOnly = true)
    public List<Option> sectionOptions(Long schoolId) {
        return sections.findBySchoolIdOrderByClassIdAscNameAsc(schoolId).stream()
                .map(s -> new Option(s.getId(), s.getName(), s.getClassId())).toList();
    }

    @Cacheable(cacheNames = "subjectOptions", key = "#schoolId")
    @Transactional(readOnly = true)
    public List<Option> subjectOptions(Long schoolId) {
        return subjects.findBySchoolIdOrderBySubjectNameAsc(schoolId).stream()
                .map(s -> new Option(s.getId(), s.getSubjectName(), s.getClassId())).toList();
    }

    @Transactional(readOnly = true)
    public Long currentYearId(Long schoolId) {
        return years.findFirstBySchoolIdAndCurrentYearTrue(schoolId).map(AcademicYear::getId)
                .orElseThrow(() -> new ResourceNotFoundException("Current academic year", schoolId));
    }

    // ------------------------------------------------------------ academic years
    @Transactional(readOnly = true)
    public List<YearResponse> listYears() {
        return years.findBySchoolIdOrderByStartDateDesc(CurrentUser.schoolId()).stream().map(AcademicService::toDto).toList();
    }

    @CacheEvict(cacheNames = {"yearOptions", "classOptions", "sectionOptions", "subjectOptions"}, allEntries = true)
    public YearResponse createYear(YearRequest r) {
        Long sid = CurrentUser.schoolId();
        AcademicYear y = new AcademicYear();
        y.setSchoolId(sid);
        applyYear(y, r, sid);
        y = years.save(y);
        audit.log("CREATE", "AcademicYear", y.getId(), null, y.getName());
        return toDto(y);
    }

    @CacheEvict(cacheNames = {"yearOptions", "classOptions", "sectionOptions", "subjectOptions"}, allEntries = true)
    public YearResponse updateYear(Long id, YearRequest r) {
        Long sid = CurrentUser.schoolId();
        AcademicYear y = years.findByIdAndSchoolId(id, sid).orElseThrow(() -> new ResourceNotFoundException("Academic year", id));
        applyYear(y, r, sid);
        audit.log("UPDATE", "AcademicYear", id, null, y.getName());
        return toDto(y);
    }

    private void applyYear(AcademicYear y, YearRequest r, Long sid) {
        if (r.currentYear()) {
            years.clearCurrent(sid);
        }
        y.setName(r.name().trim());
        y.setStartDate(r.startDate());
        y.setEndDate(r.endDate());
        y.setCurrentYear(r.currentYear());
    }

    @CacheEvict(cacheNames = {"yearOptions", "classOptions", "sectionOptions", "subjectOptions"}, allEntries = true)
    public void deleteYear(Long id) {
        AcademicYear y = years.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Academic year", id));
        years.delete(y);
        audit.log("DELETE", "AcademicYear", id, y.getName(), null);
    }

    // ------------------------------------------------------------ classes
    @Transactional(readOnly = true)
    public Page<ClassResponse> listClasses(String search, Pageable p) {
        Map<Long, String> y = yearNames(CurrentUser.schoolId());
        return classes.search(CurrentUser.schoolId(), search, p).map(c -> toDto(c, y));
    }

    @CacheEvict(cacheNames = {"yearOptions", "classOptions", "sectionOptions", "subjectOptions"}, allEntries = true)
    public ClassResponse createClass(ClassRequest r) {
        Long sid = CurrentUser.schoolId();
        years.findByIdAndSchoolId(r.academicYearId(), sid).orElseThrow(() -> new ResourceNotFoundException("Academic year", r.academicYearId()));
        SchoolClass c = new SchoolClass();
        c.setSchoolId(sid);
        c.setAcademicYearId(r.academicYearId());
        c.setName(r.name().trim());
        c.setDisplayOrder(r.displayOrder() == null ? 0 : r.displayOrder());
        c = classes.save(c);
        audit.log("CREATE", "Class", c.getId(), null, c.getName());
        return toDto(c, yearNames(sid));
    }

    @CacheEvict(cacheNames = {"yearOptions", "classOptions", "sectionOptions", "subjectOptions"}, allEntries = true)
    public ClassResponse updateClass(Long id, ClassRequest r) {
        Long sid = CurrentUser.schoolId();
        SchoolClass c = classes.findByIdAndSchoolId(id, sid).orElseThrow(() -> new ResourceNotFoundException("Class", id));
        years.findByIdAndSchoolId(r.academicYearId(), sid).orElseThrow(() -> new ResourceNotFoundException("Academic year", r.academicYearId()));
        c.setAcademicYearId(r.academicYearId());
        c.setName(r.name().trim());
        c.setDisplayOrder(r.displayOrder() == null ? 0 : r.displayOrder());
        audit.log("UPDATE", "Class", id, null, c.getName());
        return toDto(c, yearNames(sid));
    }

    @CacheEvict(cacheNames = {"yearOptions", "classOptions", "sectionOptions", "subjectOptions"}, allEntries = true)
    public void deleteClass(Long id) {
        SchoolClass c = classes.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Class", id));
        classes.delete(c);
        audit.log("DELETE", "Class", id, c.getName(), null);
    }

    // ------------------------------------------------------------ sections
    @Transactional(readOnly = true)
    public Page<SectionResponse> listSections(Long classId, String search, Pageable p) {
        Page<Section> pg = sections.search(CurrentUser.schoolId(), classId, search, p);
        Map<Long, String> cn = classNames(CurrentUser.schoolId());
        Map<Long, String> tn = teacherNames(pg.getContent().stream().map(Section::getClassTeacherId).filter(Objects::nonNull).toList());
        return pg.map(x -> toDto(x, cn, tn));
    }

    @CacheEvict(cacheNames = {"yearOptions", "classOptions", "sectionOptions", "subjectOptions"}, allEntries = true)
    public SectionResponse createSection(SectionRequest r) {
        Long sid = CurrentUser.schoolId();
        classes.findByIdAndSchoolId(r.classId(), sid).orElseThrow(() -> new ResourceNotFoundException("Class", r.classId()));
        Section s = new Section();
        s.setSchoolId(sid);
        s.setClassId(r.classId());
        s.setName(r.name().trim());
        s.setClassTeacherId(r.classTeacherId());
        s = sections.save(s);
        audit.log("CREATE", "Section", s.getId(), null, s.getName());
        return toDto(s, classNames(sid), teacherNames(s.getClassTeacherId() == null ? java.util.List.of() : java.util.List.of(s.getClassTeacherId())));
    }

    @CacheEvict(cacheNames = {"yearOptions", "classOptions", "sectionOptions", "subjectOptions"}, allEntries = true)
    public SectionResponse updateSection(Long id, SectionRequest r) {
        Long sid = CurrentUser.schoolId();
        Section s = sections.findByIdAndSchoolId(id, sid).orElseThrow(() -> new ResourceNotFoundException("Section", id));
        classes.findByIdAndSchoolId(r.classId(), sid).orElseThrow(() -> new ResourceNotFoundException("Class", r.classId()));
        s.setClassId(r.classId());
        s.setName(r.name().trim());
        s.setClassTeacherId(r.classTeacherId());
        audit.log("UPDATE", "Section", id, null, s.getName());
        return toDto(s, classNames(sid), teacherNames(s.getClassTeacherId() == null ? java.util.List.of() : java.util.List.of(s.getClassTeacherId())));
    }

    @CacheEvict(cacheNames = {"yearOptions", "classOptions", "sectionOptions", "subjectOptions"}, allEntries = true)
    public void deleteSection(Long id) {
        Section s = sections.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Section", id));
        sections.delete(s);
        audit.log("DELETE", "Section", id, s.getName(), null);
    }

    // ------------------------------------------------------------ subjects
    @Transactional(readOnly = true)
    public Page<SubjectResponse> listSubjects(Long classId, String search, Pageable p) {
        Map<Long, String> cn = classNames(CurrentUser.schoolId());
        return subjects.search(CurrentUser.schoolId(), classId, search, p).map(x -> toDto(x, cn));
    }

    @CacheEvict(cacheNames = {"yearOptions", "classOptions", "sectionOptions", "subjectOptions"}, allEntries = true)
    public SubjectResponse createSubject(SubjectRequest r) {
        Long sid = CurrentUser.schoolId();
        if (subjects.existsBySchoolIdAndSubjectCode(sid, r.subjectCode().trim())) {
            throw new ConflictException("Subject code already exists: " + r.subjectCode());
        }
        Subject s = new Subject();
        s.setSchoolId(sid);
        applySubject(s, r);
        s = subjects.save(s);
        audit.log("CREATE", "Subject", s.getId(), null, s.getSubjectName());
        return toDto(s, classNames(sid));
    }

    @CacheEvict(cacheNames = {"yearOptions", "classOptions", "sectionOptions", "subjectOptions"}, allEntries = true)
    public SubjectResponse updateSubject(Long id, SubjectRequest r) {
        Subject s = subjects.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Subject", id));
        applySubject(s, r);
        audit.log("UPDATE", "Subject", id, null, s.getSubjectName());
        return toDto(s, classNames(CurrentUser.schoolId()));
    }

    @CacheEvict(cacheNames = {"yearOptions", "classOptions", "sectionOptions", "subjectOptions"}, allEntries = true)
    public void deleteSubject(Long id) {
        Subject s = subjects.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Subject", id));
        subjects.delete(s);
        audit.log("DELETE", "Subject", id, s.getSubjectName(), null);
    }

    private void applySubject(Subject s, SubjectRequest r) {
        s.setSubjectCode(r.subjectCode().trim());
        s.setSubjectName(r.subjectName().trim());
        s.setDescription(r.description());
        s.setClassId(r.classId());
        s.setStatus(r.status() == null || r.status().isBlank() ? "ACTIVE" : r.status());
    }

    // ------------------------------------------------------------ mappers
    static YearResponse toDto(AcademicYear y) {
        return new YearResponse(y.getId(), y.getName(), y.getStartDate(), y.getEndDate(), y.isCurrentYear());
    }
    private Map<Long, String> yearNames(Long sid) {
        return years.findBySchoolIdOrderByStartDateDesc(sid).stream().collect(Collectors.toMap(AcademicYear::getId, AcademicYear::getName));
    }

    private Map<Long, String> classNames(Long sid) {
        return classes.findBySchoolIdOrderByDisplayOrderAscNameAsc(sid).stream().collect(Collectors.toMap(SchoolClass::getId, SchoolClass::getName));
    }

    private Map<Long, String> teacherNames(Collection<Long> ids) {
        if (ids.isEmpty()) return Map.of();
        return teachers.findAllById(ids).stream().collect(Collectors.toMap(Teacher::getId, t -> t.getFirstName() + " " + t.getLastName()));
    }

    static ClassResponse toDto(SchoolClass c, Map<Long, String> years) {
        return new ClassResponse(c.getId(), c.getAcademicYearId(), years.get(c.getAcademicYearId()), c.getName(), c.getDisplayOrder());
    }
    static SectionResponse toDto(Section s, Map<Long, String> classNames, Map<Long, String> teacherNames) {
        return new SectionResponse(s.getId(), s.getClassId(), classNames.get(s.getClassId()), s.getName(), s.getClassTeacherId(),
                s.getClassTeacherId() == null ? null : teacherNames.get(s.getClassTeacherId()));
    }
    static SubjectResponse toDto(Subject s, Map<Long, String> classNames) {
        return new SubjectResponse(s.getId(), s.getSubjectCode(), s.getSubjectName(), s.getDescription(), s.getClassId(),
                s.getClassId() == null ? null : classNames.get(s.getClassId()), s.getStatus());
    }
}
