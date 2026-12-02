package com.schoolmanagement;

import com.schoolmanagement.common.web.PageHelper;
import com.schoolmanagement.config.AppProperties;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PageHelperTest {

    private final PageHelper helper = new PageHelper(new AppProperties(null, null, null,
            new AppProperties.Pagination(25, 100), null, null, null));
    private final Map<String, String> allowed = Map.of("name", "firstName");

    @Test
    void capsPageSizeAtMaximum() {
        Pageable p = helper.of(0, 3000, null, allowed, "firstName");
        assertEquals(100, p.getPageSize());
    }

    @Test
    void ignoresSortFieldsThatAreNotWhitelisted() {
        Pageable p = helper.of(0, 25, "password_hash,desc", allowed, "firstName");
        assertEquals("firstName", p.getSort().iterator().next().getProperty());
    }

    @Test
    void appliesWhitelistedSortAndDirection() {
        Pageable p = helper.of(2, 10, "name,desc", allowed, "id");
        assertEquals("DESC", p.getSort().iterator().next().getDirection().name());
        assertEquals(2, p.getPageNumber());
    }
}
