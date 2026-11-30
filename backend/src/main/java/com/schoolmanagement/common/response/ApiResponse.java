package com.schoolmanagement.common.response;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiResponse<T>(boolean success, String message, T data, List<FieldError> errors) {

    public record FieldError(String field, String message) {}

    public static <T> ApiResponse<T> ok(T data, String message) {
        return new ApiResponse<>(true, message, data, null);
    }

    public static <T> ApiResponse<T> ok(T data) {
        return ok(data, "OK");
    }

    public static ApiResponse<Void> fail(String message) {
        return new ApiResponse<>(false, message, null, null);
    }

    public static ApiResponse<Void> fail(String message, List<FieldError> errors) {
        return new ApiResponse<>(false, message, null, errors);
    }
}
