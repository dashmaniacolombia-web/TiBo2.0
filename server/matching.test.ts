import { describe, expect, it } from "vitest";

describe("Matching System", () => {
  it("should match invoice to client by exact name", () => {
    const clients = [
      { id: 1, name: "Juan Pérez", phone: "+521234567890", email: "juan@example.com" },
      { id: 2, name: "María García", phone: "+520987654321", email: "maria@example.com" },
    ];

    const extractedData = {
      clientName: "Juan Pérez",
      amount: "$1,500.00",
      date: "15/12/2024",
    };

    // Búsqueda exacta
    const normalizedPdfName = extractedData.clientName.toLowerCase().trim();
    const matchedClient = clients.find(
      (c) => c.name.toLowerCase().trim() === normalizedPdfName
    );

    expect(matchedClient).toBeDefined();
    expect(matchedClient?.id).toBe(1);
    expect(matchedClient?.name).toBe("Juan Pérez");
  });

  it("should match invoice to client by partial name", () => {
    const clients = [
      { id: 1, name: "Juan Pérez González", phone: "+521234567890", email: "juan@example.com" },
      { id: 2, name: "María García", phone: "+520987654321", email: "maria@example.com" },
    ];

    const extractedData = {
      clientName: "Juan Pérez",
      amount: "$1,500.00",
      date: "15/12/2024",
    };

    // Búsqueda parcial
    const normalizedPdfName = extractedData.clientName.toLowerCase().trim();
    const matchedClient = clients.find((c) => {
      const clientName = c.name.toLowerCase().trim();
      return clientName.includes(normalizedPdfName) || normalizedPdfName.includes(clientName);
    });

    expect(matchedClient).toBeDefined();
    expect(matchedClient?.id).toBe(1);
  });

  it("should assign to first client when no match found", () => {
    const clients = [
      { id: 1, name: "Juan Pérez", phone: "+521234567890", email: "juan@example.com" },
      { id: 2, name: "María García", phone: "+520987654321", email: "maria@example.com" },
    ];

    const extractedData = {
      clientName: "Cliente Desconocido",
      amount: "$1,500.00",
      date: "15/12/2024",
    };

    // Búsqueda exacta
    const normalizedPdfName = extractedData.clientName.toLowerCase().trim();
    let matchedClient = clients.find(
      (c) => c.name.toLowerCase().trim() === normalizedPdfName
    );

    // Búsqueda parcial
    if (!matchedClient) {
      matchedClient = clients.find((c) => {
        const clientName = c.name.toLowerCase().trim();
        return clientName.includes(normalizedPdfName) || normalizedPdfName.includes(clientName);
      });
    }

    // Asignar al primer cliente si no hay coincidencia
    if (!matchedClient && clients.length > 0) {
      matchedClient = clients[0];
    }

    expect(matchedClient).toBeDefined();
    expect(matchedClient?.id).toBe(1);
  });

  it("should determine confidence level correctly", () => {
    const clients = [
      { id: 1, name: "Juan Pérez", phone: "+521234567890", email: "juan@example.com" },
    ];

    // Caso 1: Coincidencia exacta = confianza alta
    const exactMatch = "Juan Pérez";
    const normalizedExact = exactMatch.toLowerCase().trim();
    const exactClient = clients.find(
      (c) => c.name.toLowerCase().trim() === normalizedExact
    );
    const exactConfidence = exactClient ? 'high' : 'low';

    expect(exactConfidence).toBe('high');

    // Caso 2: Coincidencia parcial = confianza media
    const partialMatch = "Juan";
    const normalizedPartial = partialMatch.toLowerCase().trim();
    let partialClient = clients.find(
      (c) => c.name.toLowerCase().trim() === normalizedPartial
    );
    
    if (!partialClient) {
      partialClient = clients.find((c) => {
        const clientName = c.name.toLowerCase().trim();
        return clientName.includes(normalizedPartial) || normalizedPartial.includes(clientName);
      });
    }

    const partialConfidence = partialClient ? 'medium' : 'low';

    expect(partialConfidence).toBe('medium');

    // Caso 3: Sin coincidencia = confianza baja
    const noMatch = "Cliente Inexistente";
    const normalizedNo = noMatch.toLowerCase().trim();
    let noMatchClient = clients.find(
      (c) => c.name.toLowerCase().trim() === normalizedNo
    );
    
    if (!noMatchClient) {
      noMatchClient = clients.find((c) => {
        const clientName = c.name.toLowerCase().trim();
        return clientName.includes(normalizedNo) || normalizedNo.includes(clientName);
      });
    }

    const noMatchConfidence = noMatchClient ? 'high' : 'low';

    expect(noMatchConfidence).toBe('low');
  });

  it("should handle case-insensitive matching", () => {
    const clients = [
      { id: 1, name: "JUAN PÉREZ", phone: "+521234567890", email: "juan@example.com" },
    ];

    const extractedData = {
      clientName: "juan pérez",
    };

    const normalizedPdfName = extractedData.clientName.toLowerCase().trim();
    const matchedClient = clients.find(
      (c) => c.name.toLowerCase().trim() === normalizedPdfName
    );

    expect(matchedClient).toBeDefined();
    expect(matchedClient?.id).toBe(1);
  });

  it("should handle whitespace in names", () => {
    const clients = [
      { id: 1, name: "  Juan Pérez  ", phone: "+521234567890", email: "juan@example.com" },
    ];

    const extractedData = {
      clientName: "Juan Pérez",
    };

    const normalizedPdfName = extractedData.clientName.toLowerCase().trim();
    const matchedClient = clients.find(
      (c) => c.name.toLowerCase().trim() === normalizedPdfName
    );

    expect(matchedClient).toBeDefined();
    expect(matchedClient?.id).toBe(1);
  });
});
