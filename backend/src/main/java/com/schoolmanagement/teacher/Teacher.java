package com.schoolmanagement.teacher;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "teachers")
@Getter
@Setter
public class Teacher extends TenantEntity {
    @Column(name = "employee_code", nullable = false, length = 30)
    private String employeeCode;
    @Column(name = "first_name", nullable = false)
    private String firstName;
    @Column(name = "last_name", nullable = false)
    private String lastName;
    private String email;
    private String phone;
    private String qualification;
    @Column(name = "joining_date")
    private LocalDate joiningDate;
    private String department;
    private String designation;
    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";
    @Column(name = "profile_photo")
    private String profilePhoto;
    @Column(nullable = false)
    private boolean deleted;
}
