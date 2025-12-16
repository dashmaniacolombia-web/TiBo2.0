import { describe, expect, it } from "vitest";
import { processTemplate, validateTemplate, extractVariables, generatePreview } from "./templateProcessor";

describe("Template Processor", () => {
  it("should process template with all variables", () => {
    const template = "Hola {{nombre}}, tu factura {{numero_factura}} por {{monto}} está lista.";
    const variables = {
      nombre: "Juan Pérez",
      numero_factura: "12345",
      monto: "$1,500.00",
    };

    const result = processTemplate(template, variables);

    expect(result).toBe("Hola Juan Pérez, tu factura 12345 por $1,500.00 está lista.");
  });

  it("should handle missing optional variables", () => {
    const template = "Hola {{nombre}}, factura {{numero_factura}}. Monto: {{monto}}";
    const variables = {
      nombre: "María García",
      numero_factura: "67890",
    };

    const result = processTemplate(template, variables);

    expect(result).toBe("Hola María García, factura 67890. Monto: ");
  });

  it("should validate correct template", () => {
    const template = "Estimado {{nombre}}, adjunto factura {{numero_factura}}.";
    const result = validateTemplate(template);

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("should reject empty template", () => {
    const template = "";
    const result = validateTemplate(template);

    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("should detect unknown variables", () => {
    const template = "Hola {{nombre}}, tu {{variable_desconocida}} está lista.";
    const result = validateTemplate(template);

    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('variable_desconocida'))).toBe(true);
  });

  it("should reject template exceeding character limit", () => {
    const template = "A".repeat(1001);
    const result = validateTemplate(template);

    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('1000 caracteres'))).toBe(true);
  });

  it("should extract all variables from template", () => {
    const template = "Hola {{nombre}}, factura {{numero_factura}} por {{monto}}.";
    const variables = extractVariables(template);

    expect(variables).toEqual(['nombre', 'numero_factura', 'monto']);
  });

  it("should return empty array for template without variables", () => {
    const template = "Este es un mensaje sin variables.";
    const variables = extractVariables(template);

    expect(variables).toEqual([]);
  });

  it("should generate preview with example data", () => {
    const template = "Hola {{nombre}}, tu factura {{numero_factura}} está lista.";
    const preview = generatePreview(template);

    expect(preview).toContain("Juan Pérez");
    expect(preview).toContain("12345");
  });

  it("should handle multiple occurrences of same variable", () => {
    const template = "{{nombre}}, tu factura es {{numero_factura}}. Gracias {{nombre}}.";
    const variables = {
      nombre: "Carlos López",
      numero_factura: "99999",
    };

    const result = processTemplate(template, variables);

    expect(result).toBe("Carlos López, tu factura es 99999. Gracias Carlos López.");
  });
});
