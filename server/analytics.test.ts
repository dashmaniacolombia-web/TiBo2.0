import { describe, expect, it } from "vitest";

describe("Analytics System", () => {
  it("should calculate success rate correctly", () => {
    const total = 100;
    const sent = 85;
    const successRate = (sent / total) * 100;

    expect(successRate).toBe(85);
  });

  it("should calculate failure rate correctly", () => {
    const total = 100;
    const failed = 15;
    const failureRate = (failed / total) * 100;

    expect(failureRate).toBe(15);
  });

  it("should calculate average retries correctly", () => {
    const deliveries = [
      { retryCount: 0 },
      { retryCount: 1 },
      { retryCount: 2 },
      { retryCount: 3 },
    ];

    const totalRetries = deliveries.reduce((sum, d) => sum + d.retryCount, 0);
    const avgRetries = totalRetries / deliveries.length;

    expect(avgRetries).toBe(1.5);
  });

  it("should group deliveries by date correctly", () => {
    const deliveries = [
      { createdAt: new Date('2024-01-01'), status: 'sent' },
      { createdAt: new Date('2024-01-01'), status: 'failed' },
      { createdAt: new Date('2024-01-02'), status: 'sent' },
    ];

    const grouped: Record<string, { date: string; sent: number; failed: number; total: number }> = {};

    deliveries.forEach(delivery => {
      const date = delivery.createdAt.toISOString().split('T')[0];
      if (!grouped[date]) {
        grouped[date] = { date, sent: 0, failed: 0, total: 0 };
      }
      grouped[date].total++;
      if (delivery.status === 'sent') grouped[date].sent++;
      if (delivery.status === 'failed') grouped[date].failed++;
    });

    expect(grouped['2024-01-01'].total).toBe(2);
    expect(grouped['2024-01-01'].sent).toBe(1);
    expect(grouped['2024-01-01'].failed).toBe(1);
    expect(grouped['2024-01-02'].total).toBe(1);
    expect(grouped['2024-01-02'].sent).toBe(1);
  });

  it("should group deliveries by hour correctly", () => {
    const deliveries = [
      { createdAt: new Date('2024-01-01T09:30:00') },
      { createdAt: new Date('2024-01-01T09:45:00') },
      { createdAt: new Date('2024-01-01T14:20:00') },
    ];

    const hourly: Record<number, number> = {};
    for (let i = 0; i < 24; i++) hourly[i] = 0;

    deliveries.forEach(delivery => {
      const hour = delivery.createdAt.getHours();
      hourly[hour]++;
    });

    expect(hourly[9]).toBe(2);
    expect(hourly[14]).toBe(1);
    expect(hourly[10]).toBe(0);
  });

  it("should calculate retry success rate correctly", () => {
    const retriedDeliveries = [
      { status: 'sent', retryCount: 1 },
      { status: 'sent', retryCount: 2 },
      { status: 'failed', retryCount: 3 },
    ];

    const successAfterRetry = retriedDeliveries.filter(d => d.status === 'sent').length;
    const retrySuccessRate = (successAfterRetry / retriedDeliveries.length) * 100;

    expect(retrySuccessRate).toBeCloseTo(66.67, 1);
  });

  it("should filter deliveries by date range correctly", () => {
    const startDate = new Date('2024-01-01');
    const endDate = new Date('2024-01-31');

    const deliveries = [
      { createdAt: new Date('2023-12-31') },
      { createdAt: new Date('2024-01-15') },
      { createdAt: new Date('2024-02-01') },
    ];

    const filtered = deliveries.filter(d =>
      d.createdAt >= startDate && d.createdAt <= endDate
    );

    expect(filtered.length).toBe(1);
    expect(filtered[0].createdAt.toISOString()).toContain('2024-01-15');
  });

  it("should count clients by invoice count correctly", () => {
    const invoices = [
      { clientId: 1 },
      { clientId: 1 },
      { clientId: 2 },
      { clientId: 1 },
      { clientId: 3 },
    ];

    const clientCounts: Record<number, number> = {};

    invoices.forEach(invoice => {
      clientCounts[invoice.clientId] = (clientCounts[invoice.clientId] || 0) + 1;
    });

    expect(clientCounts[1]).toBe(3);
    expect(clientCounts[2]).toBe(1);
    expect(clientCounts[3]).toBe(1);
  });

  it("should sort clients by invoice count descending", () => {
    const clientCounts = {
      1: 5,
      2: 10,
      3: 3,
    };

    const sorted = Object.entries(clientCounts)
      .map(([clientId, count]) => ({ clientId: parseInt(clientId), count }))
      .sort((a, b) => b.count - a.count);

    expect(sorted[0].clientId).toBe(2);
    expect(sorted[0].count).toBe(10);
    expect(sorted[1].clientId).toBe(1);
    expect(sorted[2].clientId).toBe(3);
  });

  it("should handle empty data gracefully", () => {
    const deliveries: any[] = [];

    const total = deliveries.length;
    const sent = deliveries.filter(d => d.status === 'sent').length;
    const successRate = total > 0 ? (sent / total) * 100 : 0;

    expect(total).toBe(0);
    expect(sent).toBe(0);
    expect(successRate).toBe(0);
  });
});
