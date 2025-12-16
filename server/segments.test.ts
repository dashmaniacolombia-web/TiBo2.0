import { describe, expect, it } from "vitest";

describe("Client Segmentation System", () => {
  it("should filter clients by name contains", () => {
    const clients = [
      { id: 1, name: "Juan Pérez", email: "juan@example.com", phone: "123" },
      { id: 2, name: "María García", email: "maria@example.com", phone: "456" },
      { id: 3, name: "Pedro Martínez", email: "pedro@example.com", phone: "789" },
    ];

    const nameFilter = "Juan";
    const filtered = clients.filter(c =>
      c.name?.toLowerCase().includes(nameFilter.toLowerCase())
    );

    expect(filtered.length).toBe(1);
    expect(filtered[0].name).toBe("Juan Pérez");
  });

  it("should filter clients by email contains", () => {
    const clients = [
      { id: 1, name: "Juan", email: "juan@gmail.com", phone: "123" },
      { id: 2, name: "María", email: "maria@yahoo.com", phone: "456" },
      { id: 3, name: "Pedro", email: "pedro@gmail.com", phone: "789" },
    ];

    const emailFilter = "gmail";
    const filtered = clients.filter(c =>
      c.email?.toLowerCase().includes(emailFilter.toLowerCase())
    );

    expect(filtered.length).toBe(2);
    expect(filtered.map(c => c.name)).toEqual(["Juan", "Pedro"]);
  });

  it("should filter clients by email domain", () => {
    const clients = [
      { id: 1, name: "Juan", email: "juan@gmail.com", phone: "123" },
      { id: 2, name: "María", email: "maria@yahoo.com", phone: "456" },
      { id: 3, name: "Pedro", email: "pedro@gmail.com", phone: "789" },
    ];

    const domainFilter = "gmail.com";
    const filtered = clients.filter(c => {
      const domain = c.email?.split('@')[1];
      return domain === domainFilter;
    });

    expect(filtered.length).toBe(2);
    expect(filtered.map(c => c.name)).toEqual(["Juan", "Pedro"]);
  });

  it("should filter clients by minimum invoices", () => {
    const clients = [
      { id: 1, name: "Juan", invoiceCount: 5 },
      { id: 2, name: "María", invoiceCount: 2 },
      { id: 3, name: "Pedro", invoiceCount: 10 },
    ];

    const minInvoices = 5;
    const filtered = clients.filter(c => c.invoiceCount >= minInvoices);

    expect(filtered.length).toBe(2);
    expect(filtered.map(c => c.name)).toEqual(["Juan", "Pedro"]);
  });

  it("should filter clients by maximum invoices", () => {
    const clients = [
      { id: 1, name: "Juan", invoiceCount: 5 },
      { id: 2, name: "María", invoiceCount: 2 },
      { id: 3, name: "Pedro", invoiceCount: 10 },
    ];

    const maxInvoices = 5;
    const filtered = clients.filter(c => c.invoiceCount <= maxInvoices);

    expect(filtered.length).toBe(2);
    expect(filtered.map(c => c.name)).toEqual(["Juan", "María"]);
  });

  it("should filter clients by invoice range", () => {
    const clients = [
      { id: 1, name: "Juan", invoiceCount: 5 },
      { id: 2, name: "María", invoiceCount: 2 },
      { id: 3, name: "Pedro", invoiceCount: 10 },
    ];

    const minInvoices = 3;
    const maxInvoices = 8;
    const filtered = clients.filter(c =>
      c.invoiceCount >= minInvoices && c.invoiceCount <= maxInvoices
    );

    expect(filtered.length).toBe(1);
    expect(filtered[0].name).toBe("Juan");
  });

  it("should filter clients with successful deliveries", () => {
    const clients = [
      { id: 1, name: "Juan", hasSuccessful: true },
      { id: 2, name: "María", hasSuccessful: false },
      { id: 3, name: "Pedro", hasSuccessful: true },
    ];

    const filtered = clients.filter(c => c.hasSuccessful === true);

    expect(filtered.length).toBe(2);
    expect(filtered.map(c => c.name)).toEqual(["Juan", "Pedro"]);
  });

  it("should filter clients with failed deliveries", () => {
    const clients = [
      { id: 1, name: "Juan", hasFailed: false },
      { id: 2, name: "María", hasFailed: true },
      { id: 3, name: "Pedro", hasFailed: true },
    ];

    const filtered = clients.filter(c => c.hasFailed === true);

    expect(filtered.length).toBe(2);
    expect(filtered.map(c => c.name)).toEqual(["María", "Pedro"]);
  });

  it("should apply multiple filters simultaneously", () => {
    const clients = [
      { id: 1, name: "Juan Pérez", email: "juan@gmail.com", invoiceCount: 5, hasSuccessful: true },
      { id: 2, name: "María García", email: "maria@yahoo.com", invoiceCount: 2, hasSuccessful: false },
      { id: 3, name: "Pedro Martínez", email: "pedro@gmail.com", invoiceCount: 10, hasSuccessful: true },
    ];

    const filters = {
      emailDomain: "gmail.com",
      minInvoices: 5,
      hasSuccessful: true,
    };

    const filtered = clients.filter(c => {
      const domain = c.email?.split('@')[1];
      return (
        domain === filters.emailDomain &&
        c.invoiceCount >= filters.minInvoices &&
        c.hasSuccessful === filters.hasSuccessful
      );
    });

    expect(filtered.length).toBe(2);
    expect(filtered.map(c => c.name)).toEqual(["Juan Pérez", "Pedro Martínez"]);
  });

  it("should handle empty filter results", () => {
    const clients = [
      { id: 1, name: "Juan", email: "juan@gmail.com" },
      { id: 2, name: "María", email: "maria@yahoo.com" },
    ];

    const nameFilter = "Carlos";
    const filtered = clients.filter(c =>
      c.name?.toLowerCase().includes(nameFilter.toLowerCase())
    );

    expect(filtered.length).toBe(0);
  });

  it("should count clients in segment correctly", () => {
    const clients = [
      { id: 1, name: "Juan", email: "juan@gmail.com" },
      { id: 2, name: "María", email: "maria@gmail.com" },
      { id: 3, name: "Pedro", email: "pedro@yahoo.com" },
    ];

    const domainFilter = "gmail.com";
    const matchingClients = clients.filter(c => {
      const domain = c.email?.split('@')[1];
      return domain === domainFilter;
    });

    const clientCount = matchingClients.length;

    expect(clientCount).toBe(2);
  });

  it("should serialize and deserialize filters correctly", () => {
    const filters = {
      nameContains: "Juan",
      emailDomain: "gmail.com",
      minInvoices: 5,
      hasSuccessfulDeliveries: true,
    };

    const serialized = JSON.stringify(filters);
    const deserialized = JSON.parse(serialized);

    expect(deserialized).toEqual(filters);
    expect(deserialized.minInvoices).toBe(5);
    expect(deserialized.hasSuccessfulDeliveries).toBe(true);
  });
});
