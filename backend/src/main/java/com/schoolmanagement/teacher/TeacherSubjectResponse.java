package com.schoolmanagement.teacher;

public record TeacherSubjectResponse(Long id, Long teacherId, String teacherName, Long subjectId, String subjectName,
                                     Long classId, String className, Long sectionId, String sectionName) {}
