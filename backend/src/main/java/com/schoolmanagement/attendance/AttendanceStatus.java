package com.schoolmanagement.attendance;

public enum AttendanceStatus {
    PRESENT(1.0), ABSENT(0.0), LATE(1.0), HALF_DAY(0.5), LEAVE(0.0);

    /** Contribution to the attendance percentage. */
    public final double weight;

    AttendanceStatus(double weight) {
        this.weight = weight;
    }
}
