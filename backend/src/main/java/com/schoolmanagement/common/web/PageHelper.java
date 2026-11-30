package com.schoolmanagement.common.web;

import com.schoolmanagement.config.AppProperties;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * Builds Pageable objects with a hard maximum page size and a whitelist of sortable fields,
 * so a client can never request size=3000 or sort by an arbitrary column.
 */
@Component
public class PageHelper {

    private final AppProperties props;

    public PageHelper(AppProperties props) {
        this.props = props;
    }

    /**
     * @param sort      "field,asc|desc" as sent by the client (may be null)
     * @param allowed   client field name -> entity property
     * @param fallback  entity property used when sort is missing or not allowed
     */
    public Pageable of(int page, int size, String sort, Map<String, String> allowed, String fallback) {
        int safeSize = size <= 0 ? props.pagination().defaultSize() : Math.min(size, props.pagination().maxSize());
        int safePage = Math.max(page, 0);
        String property = fallback;
        Sort.Direction dir = Sort.Direction.ASC;
        if (sort != null && !sort.isBlank()) {
            String[] parts = sort.split(",");
            String mapped = allowed.get(parts[0].trim());
            if (mapped != null) {
                property = mapped;
                if (parts.length > 1 && "desc".equalsIgnoreCase(parts[1].trim())) {
                    dir = Sort.Direction.DESC;
                }
            }
        }
        return PageRequest.of(safePage, safeSize, Sort.by(dir, property).and(Sort.by(Sort.Direction.ASC, "id")));
    }
}
