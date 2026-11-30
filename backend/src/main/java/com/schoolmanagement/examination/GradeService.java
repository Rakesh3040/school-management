package com.schoolmanagement.examination;

import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.examination.ExamDtos.GradeDto;
import com.schoolmanagement.examination.ExamRepositories.GradeRepository;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;

/** Admin-configurable grading rules (cached per school; evicted on change). */
@Service
public class GradeService {

    private final GradeRepository repo;
    private final AuditService audit;

    public GradeService(GradeRepository repo, AuditService audit) {
        this.repo = repo;
        this.audit = audit;
    }

    @Cacheable(cacheNames = "grades", key = "#schoolId")
    @Transactional(readOnly = true)
    public List<GradeDto> list(Long schoolId) {
        return repo.findBySchoolIdOrderByMinPercentDesc(schoolId).stream()
                .map(g -> new GradeDto(g.getGradeName(), g.getMinPercent(), g.getMaxPercent())).toList();
    }

    @CacheEvict(cacheNames = "grades", key = "#schoolId")
    @Transactional
    public List<GradeDto> replace(Long schoolId, List<GradeDto> grades) {
        for (GradeDto g : grades) {
            if (g.minPercent().compareTo(g.maxPercent()) > 0) {
                throw new BadRequestException("Grade " + g.gradeName() + ": min is greater than max");
            }
        }
        List<GradeDto> sorted = grades.stream().sorted(Comparator.comparing(GradeDto::minPercent)).toList();
        for (int i = 1; i < sorted.size(); i++) {
            if (sorted.get(i).minPercent().compareTo(sorted.get(i - 1).maxPercent()) <= 0) {
                throw new BadRequestException("Grade ranges overlap: " + sorted.get(i - 1).gradeName() + " / " + sorted.get(i).gradeName());
            }
        }
        List<GradeDto> old = list(schoolId);
        repo.deleteBySchoolId(schoolId);
        repo.flush();
        for (GradeDto d : grades) {
            Grade g = new Grade();
            g.setSchoolId(schoolId);
            g.setGradeName(d.gradeName().trim());
            g.setMinPercent(d.minPercent());
            g.setMaxPercent(d.maxPercent());
            repo.save(g);
        }
        audit.logChange("UPDATE", "Grading", schoolId, old, list(schoolId));
        return grades;
    }

    /** Grade for a percentage (0-100); null when no rule matches. */
    public String gradeFor(Long schoolId, BigDecimal percent) {
        BigDecimal p = percent.setScale(2, java.math.RoundingMode.HALF_UP);
        return list(schoolId).stream()
                .filter(g -> p.compareTo(g.minPercent()) >= 0 && p.compareTo(g.maxPercent().add(new BigDecimal("0.99"))) <= 0)
                .map(GradeDto::gradeName).findFirst().orElse(null);
    }
}
