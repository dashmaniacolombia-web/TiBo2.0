import { describe, expect, it } from "vitest";
import { processExcelFile, validateExcelFile } from "./excelProcessor";
import * as XLSX from 'xlsx';

describe("Excel Processor", () => {
  it("should process valid Excel file with client data", async () => {
    // Crear un Excel de prueba
    const testData = [
      { 'Nombre de Cliente': 'Juan Pérez', 'Número de Teléfono': '+1234567890', 'Email': 'juan@example.com' },
      { 'Nombre de Cliente': 'María García', 'Número de Teléfono': '+0987654321', 'Email': 'maria@example.com' },
    ];

    const worksheet = XLSX.utils.json_to_sheet(testData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Clientes');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    const result = await processExcelFile(buffer);

    expect(result.clients).toHaveLength(2);
    expect(result.clients[0]?.name).toBe('Juan Pérez');
    expect(result.clients[0]?.phone).toBe('+1234567890');
    expect(result.clients[0]?.email).toBe('juan@example.com');
    expect(result.errors).toHaveLength(0);
  });

  it("should validate phone numbers correctly", async () => {
    const testData = [
      { 'Nombre': 'Test User', 'Teléfono': '123', 'Email': 'test@test.com' }, // Teléfono inválido
    ];

    const worksheet = XLSX.utils.json_to_sheet(testData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Clientes');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    const result = await processExcelFile(buffer);

    expect(result.clients).toHaveLength(0);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]).toContain('Formato de teléfono inválido');
  });

  it("should clean phone numbers by removing spaces and special characters", async () => {
    const testData = [
      { 'Nombre': 'Test User', 'Teléfono': '+1 (234) 567-8900', 'Email': 'test@test.com' },
    ];

    const worksheet = XLSX.utils.json_to_sheet(testData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Clientes');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    const result = await processExcelFile(buffer);

    expect(result.clients).toHaveLength(1);
    expect(result.clients[0]?.phone).toBe('+12345678900');
  });

  it("should handle missing email gracefully", async () => {
    const testData = [
      { 'Nombre': 'Test User', 'Teléfono': '+1234567890' }, // Sin email
    ];

    const worksheet = XLSX.utils.json_to_sheet(testData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Clientes');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    const result = await processExcelFile(buffer);

    expect(result.clients).toHaveLength(1);
    expect(result.clients[0]?.email).toBeNull();
  });
});
