import { describe, expect, it } from "vitest";
import { extractInvoiceNumberFromFilename } from "./pdfProcessor";

describe("PDF Processor", () => {
  it("should extract invoice number from standard filename pattern", () => {
    const filename = "factura_12345.pdf";
    const invoiceNumber = extractInvoiceNumberFromFilename(filename);

    expect(invoiceNumber).toBe("12345");
  });

  it("should extract invoice number from filename with hyphen", () => {
    const filename = "factura-67890.pdf";
    const invoiceNumber = extractInvoiceNumberFromFilename(filename);

    expect(invoiceNumber).toBe("67890");
  });

  it("should extract invoice number from filename with space", () => {
    const filename = "factura 99999.pdf";
    const invoiceNumber = extractInvoiceNumberFromFilename(filename);

    expect(invoiceNumber).toBe("99999");
  });

  it("should extract invoice number from filename without prefix", () => {
    const filename = "12345.pdf";
    const invoiceNumber = extractInvoiceNumberFromFilename(filename);

    expect(invoiceNumber).toBe("12345");
  });

  it("should handle uppercase FACTURA prefix", () => {
    const filename = "FACTURA_54321.pdf";
    const invoiceNumber = extractInvoiceNumberFromFilename(filename);

    expect(invoiceNumber).toBe("54321");
  });

  it("should return null for filename without numbers", () => {
    const filename = "factura.pdf";
    const invoiceNumber = extractInvoiceNumberFromFilename(filename);

    expect(invoiceNumber).toBeNull();
  });

  it("should extract first number if multiple numbers exist", () => {
    const filename = "factura_123_456.pdf";
    const invoiceNumber = extractInvoiceNumberFromFilename(filename);

    expect(invoiceNumber).toBe("123");
  });
});
