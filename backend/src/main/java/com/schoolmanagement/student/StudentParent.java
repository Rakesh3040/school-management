package com.schoolmanagement.student;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serializable;

@Entity
@Table(name = "student_parents")
@IdClass(StudentParent.Key.class)
@Getter
@Setter
@NoArgsConstructor
public class StudentParent {

    @Id
    @Column(name = "student_id")
    private Long studentId;
    @Id
    @Column(name = "parent_id")
    private Long parentId;
    @Column(nullable = false, length = 30)
    private String relation = "GUARDIAN";

    public StudentParent(Long studentId, Long parentId, String relation) {
        this.studentId = studentId;
        this.parentId = parentId;
        this.relation = relation;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @EqualsAndHashCode
    public static class Key implements Serializable {
        private Long studentId;
        private Long parentId;
    }
}
