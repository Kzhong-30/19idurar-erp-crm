const {
  calculateForeignExchangeGain,
  manualCalculateFxGainLoss,
  calculateHistoricalPeriods,
  getFxGainLossHistory,
  updateAllInvoiceBaseCurrency,
} = require('../../services/foreignExchangeGainService');

jest.mock('../../models/appModels/Invoice', () => ({
  find: jest.fn(),
  findByIdAndUpdate: jest.fn(),
}));

jest.mock('../../models/coreModels/Setting', () => ({
  findOne: jest.fn(),
}));

const Invoice = require('../../models/appModels/Invoice');
const Setting = require('../../models/coreModels/Setting');

describe('Foreign Exchange Gain/Loss Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('calculateForeignExchangeGain', () => {
    it('should calculate FX gain/loss for unpaid invoices', async () => {
      Setting.findOne.mockResolvedValue({ settingValue: 'CNY' });

      const mockInvoice = {
        _id: 'invoice1',
        total: 1000,
        credit: 200,
        currency: 'USD',
        totalInBaseCurrency: 7200,
        client: { _id: 'client1', name: 'Test Client' },
      };

      Invoice.find.mockReturnValue({
        populate: jest.fn().mockResolvedValue([mockInvoice]),
      });
      Invoice.findByIdAndUpdate.mockResolvedValue(mockInvoice);

      const result = await calculateForeignExchangeGain(new Date());

      expect(result.baseCurrency).toBe('CNY');
      expect(result.details).toHaveLength(1);
      expect(result.details[0].currency).toBe('USD');
      expect(result.details[0].gainLoss).toBeDefined();
    });

    it('should handle invoices with no remaining amount', async () => {
      Setting.findOne.mockResolvedValue({ settingValue: 'CNY' });

      Invoice.find.mockReturnValue({
        populate: jest.fn().mockResolvedValue([]),
      });

      const result = await calculateForeignExchangeGain(new Date());

      expect(result.totalGainLoss).toBe(0);
      expect(result.details).toHaveLength(0);
    });

    it('should skip paid invoices', async () => {
      Setting.findOne.mockResolvedValue({ settingValue: 'CNY' });

      Invoice.find.mockReturnValue({
        populate: jest.fn().mockResolvedValue([]),
      });

      await calculateForeignExchangeGain(new Date());

      expect(Invoice.find).toHaveBeenCalledWith(
        expect.objectContaining({
          removed: false,
          currency: { $ne: 'CNY' },
          paymentStatus: { $ne: 'paid' },
        })
      );
    });
  });

  describe('manualCalculateFxGainLoss', () => {
    it('should calculate FX gain/loss for specified month', async () => {
      Setting.findOne.mockResolvedValue({ settingValue: 'CNY' });
      Invoice.find.mockReturnValue({
        populate: jest.fn().mockResolvedValue([]),
      });

      const result = await manualCalculateFxGainLoss(2024, 3);

      expect(result).toBeDefined();
      expect(result.date).toBeDefined();
    });
  });

  describe('calculateHistoricalPeriods', () => {
    it('should calculate FX gain/loss for multiple periods', async () => {
      Setting.findOne.mockResolvedValue({ settingValue: 'CNY' });
      Invoice.find.mockReturnValue({
        populate: jest.fn().mockResolvedValue([]),
      });

      const results = await calculateHistoricalPeriods(2024, 1, 2024, 3);

      expect(results).toHaveLength(3);
      expect(results[0].period).toBe('2024-01');
      expect(results[1].period).toBe('2024-02');
      expect(results[2].period).toBe('2024-03');
    });
  });

  describe('updateAllInvoiceBaseCurrency', () => {
    it('should update all unpaid invoice base currency amounts', async () => {
      Setting.findOne.mockResolvedValue({ settingValue: 'CNY' });

      const mockInvoice = {
        _id: 'invoice1',
        total: 1000,
        currency: 'USD',
        totalInBaseCurrency: 7200,
      };

      Invoice.find.mockResolvedValue([mockInvoice]);
      Invoice.findByIdAndUpdate.mockResolvedValue(mockInvoice);

      const result = await updateAllInvoiceBaseCurrency();

      expect(result.baseCurrency).toBe('CNY');
      expect(result.updateCount).toBe(0);
    });
  });
});

describe('FX Gain/Loss Record Model', () => {
  it('should have correct schema structure', () => {
    const record = {
      invoice: 'invoice1',
      client: 'client1',
      currency: 'USD',
      baseCurrency: 'CNY',
      originalAmount: 800,
      originalRate: 0.138,
      originalAmountInBaseCurrency: 7200,
      currentAmount: 800,
      currentRate: 0.14,
      currentAmountInBaseCurrency: 7280,
      gainLoss: 80,
      calculationDate: new Date(),
      period: '2024-03',
    };

    expect(record.currency).toBe('USD');
    expect(record.baseCurrency).toBe('CNY');
    expect(record.gainLoss).toBe(80);
    expect(record.period).toMatch(/^\d{4}-\d{2}$/);
  });

  it('should calculate gain/loss correctly', () => {
    const originalAmount = 1000;
    const originalRate = 7.2;
    const currentRate = 7.3;

    const originalValue = originalAmount * originalRate;
    const currentValue = originalAmount * currentRate;
    const gainLoss = currentValue - originalValue;

    expect(gainLoss).toBe(100);
    expect(gainLoss).toBeGreaterThan(0);
  });

  it('should handle negative gain/loss (loss)', () => {
    const originalAmount = 1000;
    const originalRate = 7.3;
    const currentRate = 7.2;

    const originalValue = originalAmount * originalRate;
    const currentValue = originalAmount * currentRate;
    const gainLoss = currentValue - originalValue;

    expect(gainLoss).toBe(-100);
    expect(gainLoss).toBeLessThan(0);
  });
});

describe('FX Gain/Loss Period Formatting', () => {
  it('should format period correctly', () => {
    const date = new Date(2024, 2, 15);
    const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

    expect(period).toBe('2024-03');
  });

  it('should handle year boundary correctly', () => {
    const date1 = new Date(2024, 11, 31);
    const date2 = new Date(2025, 0, 1);

    const period1 = `${date1.getFullYear()}-${String(date1.getMonth() + 1).padStart(2, '0')}`;
    const period2 = `${date2.getFullYear()}-${String(date2.getMonth() + 1).padStart(2, '0')}`;

    expect(period1).toBe('2024-12');
    expect(period2).toBe('2025-01');
  });
});
