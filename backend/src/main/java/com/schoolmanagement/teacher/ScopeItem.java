package com.schoolmanagement.teacher;

/** A class/section a teacher is allowed to work with. */
public record ScopeItem(Long classId, String className, Long sectionId, String sectionName) {}
