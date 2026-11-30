package com.schoolmanagement.student;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "students")
@Getter
@Setter
public class Student extends TenantEntity {
    @Column(name = "student_code", nullable = false, length = 30)
    private String studentCode;
    @Column(name = "admission_number", nullable = false, length = 30)
    private String admissionNumber;
    @Column(name = "first_name", nullable = false)
    private String firstName;
    @Column(name = "last_name", nullable = false)
    private String lastName;
    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;
    private String gender;
    private String email;
    private String phone;
    @Column(name = "admission_date")
    private LocalDate admissionDate;
    @Column(name = "class_id")
    private Long classId;
    @Column(name = "section_id")
    private Long sectionId;
    @Column(name = "roll_number")
    private Integer rollNumber;
    private String address;
    private String city;
    private String state;
    @Column(name = "postal_code")
    private String postalCode;
    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";
    @Column(name = "profile_photo")
    private String profilePhoto;
    @Column(nullable = false)
    private boolean deleted;

    public String fullName() {
        return firstName + " " + lastName;
    }
}
