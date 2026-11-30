package com.schoolmanagement.common.entity;

import jakarta.persistence.Column;
import jakarta.persistence.MappedSuperclass;
import lombok.Getter;
import lombok.Setter;

/** Base for every school-owned row. school_id is always taken from the JWT, never from the request body. */
@MappedSuperclass
@Getter
@Setter
public abstract class TenantEntity extends BaseEntity {

    @Column(name = "school_id", nullable = false, updatable = false)
    private Long schoolId;
}
