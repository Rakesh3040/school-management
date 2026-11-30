package com.schoolmanagement.common.util;

import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;

import java.util.ArrayList;
import java.util.List;

/** Tiny helper for aggregate (GROUP BY) queries that do not map to entities. */
public final class Jpql {
    private final EntityManager em;

    public Jpql(EntityManager em) {
        this.em = em;
    }

    private Query query(String jpql, Object[] kv) {
        Query q = em.createQuery(jpql);
        for (int i = 0; i < kv.length; i += 2) {
            q.setParameter((String) kv[i], kv[i + 1]);
        }
        return q;
    }

    @SuppressWarnings("unchecked")
    public List<Object[]> rows(String jpql, Object... kv) {
        List<Object[]> out = new ArrayList<>();
        for (Object o : (List<Object>) query(jpql, kv).getResultList()) {
            out.add(o instanceof Object[] arr ? arr : new Object[]{o});
        }
        return out;
    }

    public List<Object[]> rows(int max, String jpql, Object... kv) {
        Query q = query(jpql, kv);
        q.setMaxResults(max);
        @SuppressWarnings("unchecked")
        List<Object> list = q.getResultList();
        List<Object[]> out = new ArrayList<>();
        for (Object o : list) {
            out.add(o instanceof Object[] arr ? arr : new Object[]{o});
        }
        return out;
    }

    public long count(String jpql, Object... kv) {
        Object o = query(jpql, kv).getSingleResult();
        return o == null ? 0 : ((Number) o).longValue();
    }

    public double number(String jpql, Object... kv) {
        Object o = query(jpql, kv).getSingleResult();
        return o == null ? 0 : ((Number) o).doubleValue();
    }
}
