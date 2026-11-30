package com.schoolmanagement.parent;

import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.ConflictException;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.parent.ParentDtos.*;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.student.StudentParentRepository;
import com.schoolmanagement.student.StudentRepository;
import com.schoolmanagement.academic.AcademicRepositories.SchoolClassRepository;
import com.schoolmanagement.academic.AcademicRepositories.SectionRepository;
import com.schoolmanagement.user.Role;
import com.schoolmanagement.user.UserAccountService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class ParentService {

    private final ParentRepository parents;
    private final StudentParentRepository links;
    private final StudentRepository students;
    private final SchoolClassRepository classes;
    private final SectionRepository sections;
    private final UserAccountService accounts;
    private final AuditService audit;

    public ParentService(ParentRepository parents, StudentParentRepository links, StudentRepository students,
                         SchoolClassRepository classes, SectionRepository sections, UserAccountService accounts,
                         AuditService audit) {
        this.parents = parents;
        this.links = links;
        this.students = students;
        this.classes = classes;
        this.sections = sections;
        this.accounts = accounts;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public Page<ParentResponse> search(String search, String status, Pageable pageable) {
        String s = search == null ? "" : search.trim().toLowerCase();
        return parents.search(CurrentUser.schoolId(), s, "%" + s + "%", status == null ? "" : status, pageable).map(ParentService::toDto);
    }

    @Transactional(readOnly = true)
    public ParentResponse get(Long id) {
        return toDto(find(id));
    }

    public ParentResponse create(ParentRequest r) {
        Long sid = CurrentUser.schoolId();
        if (parents.existsBySchoolIdAndParentCode(sid, r.parentCode().trim())) {
            throw new ConflictException("Parent code already exists: " + r.parentCode());
        }
        Parent p = new Parent();
        p.setSchoolId(sid);
        apply(p, r);
        p = parents.save(p);
        accounts.createFor(sid, Role.PARENT, p.getId(), p.getParentCode().toLowerCase(), p.getFirstName() + " " + p.getLastName(), p.getEmail());
        audit.logChange("CREATE", "Parent", p.getId(), null, toDto(p));
        return toDto(p);
    }

    public ParentResponse update(Long id, ParentRequest r) {
        Parent p = find(id);
        if (!p.getParentCode().equals(r.parentCode().trim()) && parents.existsBySchoolIdAndParentCode(p.getSchoolId(), r.parentCode().trim())) {
            throw new ConflictException("Parent code already exists: " + r.parentCode());
        }
        ParentResponse old = toDto(p);
        apply(p, r);
        accounts.syncProfile(Role.PARENT, id, p.getFirstName() + " " + p.getLastName(), p.getEmail(), p.getStatus());
        audit.logChange("UPDATE", "Parent", id, old, toDto(p));
        return toDto(p);
    }

    public void delete(Long id) {
        Parent p = find(id);
        ParentResponse old = toDto(p);
        p.setDeleted(true);
        p.setStatus("INACTIVE");
        accounts.syncProfile(Role.PARENT, id, p.getFirstName() + " " + p.getLastName(), p.getEmail(), "INACTIVE");
        audit.logChange("DELETE", "Parent", id, old, toDto(p));
    }

    /** The signed-in parent's children (child selector). */
    @Transactional(readOnly = true)
    public List<ChildResponse> myChildren() {
        Long sid = CurrentUser.schoolId();
        return links.findStudentIdsByParentId(CurrentUser.get().profileId()).stream()
                .map(id -> students.findByIdAndSchoolIdAndDeletedFalse(id, sid).orElse(null))
                .filter(s -> s != null)
                .map(s -> new ChildResponse(s.getId(), s.fullName(),
                        s.getClassId() == null ? null : classes.findByIdAndSchoolId(s.getClassId(), sid).map(c -> c.getName()).orElse(null),
                        s.getSectionId() == null ? null : sections.findByIdAndSchoolId(s.getSectionId(), sid).map(x -> x.getName()).orElse(null)))
                .toList();
    }

    private Parent find(Long id) {
        return parents.findByIdAndSchoolIdAndDeletedFalse(id, CurrentUser.schoolId())
                .orElseThrow(() -> new ResourceNotFoundException("Parent", id));
    }

    private void apply(Parent p, ParentRequest r) {
        p.setParentCode(r.parentCode().trim());
        p.setFirstName(r.firstName().trim());
        p.setLastName(r.lastName().trim());
        p.setEmail(r.email());
        p.setPhone(r.phone());
        p.setOccupation(r.occupation());
        p.setAddress(r.address());
        p.setStatus(r.status() == null || r.status().isBlank() ? "ACTIVE" : r.status());
    }

    static ParentResponse toDto(Parent p) {
        return new ParentResponse(p.getId(), p.getParentCode(), p.getFirstName(), p.getLastName(),
                p.getFirstName() + " " + p.getLastName(), p.getEmail(), p.getPhone(), p.getOccupation(), p.getAddress(), p.getStatus());
    }
}
