package com.schoolmanagement.parent;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public final class ParentDtos {
    private ParentDtos() {}

    public record ParentRequest(@NotBlank String parentCode, @NotBlank String firstName, @NotBlank String lastName,
                                @Email String email,
                                @Pattern(regexp = "^$|^[0-9+\\- ]{7,15}$", message = "Invalid phone number") String phone,
                                String occupation, String address, String status) {}

    public record ParentResponse(Long id, String parentCode, String firstName, String lastName, String name, String email,
                                 String phone, String occupation, String address, String status) {}

    /** Child shown in the parent's child selector. */
    public record ChildResponse(Long studentId, String name, String className, String section) {}
}
