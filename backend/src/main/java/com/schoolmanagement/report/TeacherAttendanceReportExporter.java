package com.schoolmanagement.report;

import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.AttendanceRecord;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.util.List;

@Component
public class TeacherAttendanceReportExporter {
    private static final String[] HEADERS = {
            "Date", "Teacher", "Employee ID", "Status", "IN time", "OUT time",
            "Worked hours", "IN location", "OUT location", "Geofence override"
    };

    public byte[] xlsx(List<AttendanceRecord> records) {
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Teacher attendance");
            Row header = sheet.createRow(0);
            for (int i = 0; i < HEADERS.length; i++) header.createCell(i).setCellValue(HEADERS[i]);
            int rowIndex = 1;
            for (AttendanceRecord record : records) {
                Row row = sheet.createRow(rowIndex++);
                row.createCell(0).setCellValue(record.attendanceDate().toString());
                row.createCell(1).setCellValue(record.teacherName());
                row.createCell(2).setCellValue(record.employeeCode());
                row.createCell(3).setCellValue(record.status().name());
                row.createCell(4).setCellValue(time(record.inAt()));
                row.createCell(5).setCellValue(time(record.outAt()));
                row.createCell(6).setCellValue(record.workedMinutes() / 60.0);
                row.createCell(7).setCellValue(location(record.inLatitude(), record.inLongitude()));
                row.createCell(8).setCellValue(location(record.outLatitude(), record.outLongitude()));
                row.createCell(9).setCellValue(record.inOverridden() || record.outOverridden() ? "Yes" : "No");
            }
            for (int i = 0; i < HEADERS.length; i++) sheet.autoSizeColumn(i);
            workbook.write(output);
            return output.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Could not generate Excel attendance report", e);
        }
    }

    public byte[] pdf(List<AttendanceRecord> records, LocalDate from, LocalDate to) {
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            PDType1Font regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            PDType1Font bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDPage page = new PDPage(PDRectangle.A4);
            document.addPage(page);
            PDPageContentStream stream = new PDPageContentStream(document, page);
            float y = page.getMediaBox().getHeight() - 42;
            write(stream, bold, 15, 36, y, "Teacher Attendance Report");
            y -= 18;
            write(stream, regular, 9, 36, y, "Period: " + from + " to " + to);
            y -= 24;
            for (AttendanceRecord record : records) {
                if (y < 42) {
                    stream.close();
                    page = new PDPage(PDRectangle.A4);
                    document.addPage(page);
                    stream = new PDPageContentStream(document, page);
                    y = page.getMediaBox().getHeight() - 42;
                }
                String line = record.attendanceDate() + " | " + record.employeeCode() + " " + record.teacherName()
                        + " | " + record.status() + " | IN " + time(record.inAt())
                        + " | OUT " + time(record.outAt()) + " | " + (record.workedMinutes() / 60.0) + "h";
                write(stream, regular, 8, 36, y, ascii(line));
                y -= 14;
            }
            stream.close();
            document.save(output);
            return output.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Could not generate PDF attendance report", e);
        }
    }

    private static void write(PDPageContentStream stream, PDType1Font font, int size,
                              float x, float y, String text) throws IOException {
        stream.beginText();
        stream.setFont(font, size);
        stream.newLineAtOffset(x, y);
        stream.showText(ascii(text));
        stream.endText();
    }

    private static String time(java.time.LocalDateTime value) {
        return value == null ? "—" : value.toLocalTime().toString();
    }

    private static String location(java.math.BigDecimal lat, java.math.BigDecimal lng) {
        return lat == null || lng == null ? "" : lat + ", " + lng;
    }

    private static String ascii(String value) {
        return value.replaceAll("[^\\x20-\\x7E]", "?");
    }
}
