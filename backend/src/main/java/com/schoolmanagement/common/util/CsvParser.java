package com.schoolmanagement.common.util;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/** Minimal RFC-4180 style CSV reader (quoted fields, escaped quotes, BOM). */
public final class CsvParser {
    private CsvParser() {}

    public static List<String[]> parse(InputStream in) throws IOException {
        List<String[]> rows = new ArrayList<>();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            StringBuilder field = new StringBuilder();
            List<String> row = new ArrayList<>();
            boolean quoted = false;
            boolean first = true;
            int ch;
            while ((ch = r.read()) != -1) {
                if (first) {
                    first = false;
                    if (ch == 0xFEFF) continue;          // strip BOM
                }
                char c = (char) ch;
                if (quoted) {
                    if (c == '"') {
                        r.mark(1);
                        int next = r.read();
                        if (next == '"') field.append('"');
                        else { quoted = false; if (next != -1) { r.reset(); } }
                    } else field.append(c);
                } else if (c == '"') quoted = true;
                else if (c == ',') { row.add(field.toString().trim()); field.setLength(0); }
                else if (c == '\n' || c == '\r') {
                    if (c == '\r') { r.mark(1); int n = r.read(); if (n != '\n' && n != -1) r.reset(); }
                    row.add(field.toString().trim());
                    field.setLength(0);
                    if (!(row.size() == 1 && row.get(0).isEmpty())) rows.add(row.toArray(new String[0]));
                    row = new ArrayList<>();
                } else field.append(c);
            }
            if (field.length() > 0 || !row.isEmpty()) {
                row.add(field.toString().trim());
                rows.add(row.toArray(new String[0]));
            }
        }
        return rows;
    }
}
