package com.schoolmanagement.security;

import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.student.Student;
import com.schoolmanagement.student.StudentParentRepository;
import com.schoolmanagement.student.StudentRepository;
import com.schoolmanagement.teacher.TeacherSubjectRepository;
import com.schoolmanagement.user.Role;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Object-level authorization. Authentication is not authorization: even with a valid JWT, a parent
 * who changes studentId in a request must be rejected here, on the server.
 */
@Component
public class AccessGuard {

    private final StudentRepository students;
    private final StudentParentRepository links;
    private final TeacherSubjectRepository teacherSubjects;

    public AccessGuard(StudentRepository students, StudentParentRepository links, TeacherSubjectRepository teacherSubjects) {
        this.students = students;
        this.links = links;
        this.teacherSubjects = teacherSubjects;
    }

    /** Loads the student (tenant-checked) and verifies the caller may see this student. */
    @Transactional(readOnly = true)
    public Student loadStudent(Long studentId) {
        AuthUser u = CurrentUser.get();
        Student s = students.findByIdAndSchoolIdAndDeletedFalse(studentId, u.schoolId())
                .orElseThrow(() -> new ResourceNotFoundException("Student", studentId));
        boolean allowed = switch (u.role()) {
            case ADMIN -> true;
            case STUDENT -> studentId.equals(u.profileId());
            case PARENT -> links.existsByStudentIdAndParentId(studentId, u.profileId());
            case TEACHER -> s.getClassId() != null && s.getSectionId() != null
                    && canTeach(u.profileId(), s.getClassId(), s.getSectionId());
        };
        if (!allowed) {
            throw new AccessDeniedException("Student is outside your access scope");
        }
        return s;
    }

    /** Tenant-checked load without role scoping, for internal rules that apply their own check. */
    @Transactional(readOnly = true)
    public Student loadStudentUnscoped(Long studentId) {
        return students.findByIdAndSchoolIdAndDeletedFalse(studentId, CurrentUser.schoolId()).orElse(null);
    }

    /** ADMIN always; TEACHER only for classes/sections they teach or are class teacher of. */
    @Transactional(readOnly = true)
    public void assertCanManageClassSection(Long classId, Long sectionId) {
        AuthUser u = CurrentUser.get();
        if (u.role() == Role.ADMIN) return;
        if (u.role() == Role.TEACHER && canTeach(u.profileId(), classId, sectionId)) return;
        throw new AccessDeniedException("Class/section is outside your access scope");
    }

    /** Stricter: teacher must teach this subject in the class/section (or be admin). */
    @Transactional(readOnly = true)
    public void assertCanTeachSubject(Long classId, Long sectionId, Long subjectId) {
        AuthUser u = CurrentUser.get();
        if (u.role() == Role.ADMIN) return;
        if (u.role() == Role.TEACHER && teacherSubjects.teachesSubject(u.profileId(), classId, sectionId, subjectId)) return;
        throw new AccessDeniedException("You do not teach this subject in the selected class");
    }

    /**
     * Students always resolve to themselves (the requested id is ignored);
     * parents / teachers / admins must name a student they are allowed to see.
     */
    public Long resolveStudentId(Long requested) {
        AuthUser u = CurrentUser.get();
        if (u.role() == Role.STUDENT) {
            return u.profileId();
        }
        if (requested == null) {
            throw new com.schoolmanagement.common.exception.BadRequestException("studentId is required");
        }
        loadStudent(requested);
        return requested;
    }

    /** Student ids visible to a parent (own children). */
    public List<Long> childIdsOfCurrentParent() {
        return links.findStudentIdsByParentId(CurrentUser.get().profileId());
    }

    private boolean canTeach(Long teacherId, Long classId, Long sectionId) {
        return teacherSubjects.teaches(teacherId, classId, sectionId) || teacherSubjects.isClassTeacher(teacherId, classId, sectionId);
    }
}
