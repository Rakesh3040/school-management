package com.schoolmanagement.student;

/** Lightweight projection for list screens (no entity loading, no N+1). */
public record StudentListResponse(Long id, String studentCode, String admissionNumber, String name,
                                  String className, String section, Integer rollNumber, String phone,
                                  String status, boolean hasPhoto, Long classId, Long sectionId) {}
