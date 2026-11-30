package com.schoolmanagement.student;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface StudentParentRepository extends JpaRepository<StudentParent, StudentParent.Key> {

    boolean existsByStudentIdAndParentId(Long studentId, Long parentId);

    @Query("select sp.studentId from StudentParent sp where sp.parentId = :parentId")
    List<Long> findStudentIdsByParentId(@Param("parentId") Long parentId);

    @Query("""
            select new com.schoolmanagement.student.ParentLink(p.id, concat(p.firstName, ' ', p.lastName), sp.relation, p.phone)
            from StudentParent sp join com.schoolmanagement.parent.Parent p on p.id = sp.parentId
            where sp.studentId = :studentId
            """)
    List<ParentLink> findParentLinks(@Param("studentId") Long studentId);

    @Query("select sp.parentId from StudentParent sp where sp.studentId in :studentIds")
    List<Long> findParentIdsByStudentIds(@Param("studentIds") List<Long> studentIds);

    @Modifying
    @Query("delete from StudentParent sp where sp.studentId = :studentId and sp.parentId = :parentId")
    int unlink(@Param("studentId") Long studentId, @Param("parentId") Long parentId);
}
