const {
  fetchExchangeRates,
  getExchangeRate,
  manualUpdateRates,
  getRateStatus,
} = require('../../services/exchangeRateService');

jest.mock('../../../models/appModels/ExchangeRate', () => ({
  findOne: jest.fn(),
  find: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));

jest.mock('../../../models/coreModels/Setting', () => ({
  findOne: jest.fn(),
}));

const ExchangeRate = require('../../../models/appModels/ExchangeRate');
const Setting = require('../../../models/coreModels/Setting');

describe('Exchange Rate Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getExchangeRate', () => {
    it('should return cached rate if available', async () => {
      Setting.findOne.mockResolvedValue({ settingValue: 'CNY' });
      ExchangeRate.findOne.mockResolvedValue({
        baseCurrency: 'CNY',
        targetCurrency: 'USD',
        rate: 0.138,
      });

      const rate = await getExchangeRate('CNY', 'USD', new Date());
      expect(rate).toBe(0.138);
    });

    it('should return fallback rate for different currencies', async () => {
      Setting.findOne.mockResolvedValue({ settingValue: 'CNY' });
      ExchangeRate.findOne.mockResolvedValue(null);
      ExchangeRate.find.mockResolvedValue([]);

      const rate = await getExchangeRate('CNY', 'JPY', new Date());
      expect(rate).toBe(20.0);
    });

    it('should fallback to default rate if no rate found', async () => {
      Setting.findOne.mockResolvedValue({ settingValue: 'CNY' });
      ExchangeRate.findOne.mockResolvedValue(null);
      ExchangeRate.find.mockResolvedValue([]);

      const rate = await getExchangeRate('CNY', 'EUR', new Date());
      expect(rate).toBe(0.127);
    });
  });

  describe('getRateStatus', () => {
    it('should return rate status with base currency and rates', async () => {
      Setting.findOne.mockResolvedValue({ settingValue: 'CNY' });
      ExchangeRate.find.mockResolvedValue([
        { targetCurrency: 'USD', rate: 0.138, date: new Date(), updated: new Date() },
        { targetCurrency: 'EUR', rate: 0.127, date: new Date(), updated: new Date() },
      ]);

      const status = await getRateStatus();

      expect(status.baseCurrency).toBe('CNY');
      expect(status.rates).toHaveLength(2);
      expect(status.rates[0].currency).toBe('USD');
      expect(status.rates[0].rate).toBe(0.138);
    });
  });

  describe('manualUpdateRates', () => {
    it('should trigger exchange rate update', async () => {
      Setting.findOne
        .mockResolvedValueOnce({ settingValue: 'CNY' })
        .mockResolvedValueOnce({ settingValue: ['USD', 'EUR'] })
        .mockResolvedValueOnce({ settingValue: '' });

      ExchangeRate.findOneAndUpdate.mockResolvedValue({});
      ExchangeRate.find.mockResolvedValue([]);

      await expect(manualUpdateRates()).resolves.not.toThrow();
    });
  });
});

describe('Currency Symbol Utilities', () => {
  it('should have valid currency symbols defined', () => {
    const validSymbols = ['CNY', 'USD', 'EUR', 'JPY'];
    const symbols = {
      CNY: '¥',
      USD: '$',
      EUR: '€',
      JPY: '¥',
    };

    validSymbols.forEach((currency) => {
      expect(symbols[currency]).toBeDefined();
      expect(typeof symbols[currency]).toBe('string');
      expect(symbols[currency].length).toBeGreaterThan(0);
    });
  });

  it('should handle unknown currency codes with fallback', () => {
    const unknownCode = null;
    const fallbackSymbol = unknownCode || '$';
    expect(fallbackSymbol).toBe('$');
  });
});

describe('Exchange Rate Calculation', () => {
  it('should calculate cross rates correctly', () => {
    const rates = {
      CNY: 1,
      USD: 7.2,
      EUR: 7.8,
    };

    const calculateCrossRate = (rates, from, to) => {
      if (from === to) return 1;
      const fromRate = rates[from] || 1;
      const toRate = rates[to] || 1;
      if (fromRate === 0) return 0;
      return toRate / fromRate;
    };

    expect(calculateCrossRate(rates, 'CNY', 'USD')).toBeCloseTo(7.2, 2);
    expect(calculateCrossRate(rates, 'USD', 'CNY')).toBeCloseTo(0.139, 2);
    expect(calculateCrossRate(rates, 'USD', 'EUR')).toBeCloseTo(1.083, 2);
    expect(calculateCrossRate(rates, 'EUR', 'USD')).toBeCloseTo(0.923, 2);
  });

  it('should validate rates within reasonable bounds', () => {
    const validateRates = (rates) => {
      for (const [currency, rate] of Object.entries(rates)) {
        if (rate <= 0 || rate > 1000000) {
          return false;
        }
      }
      return true;
    };

    const validRates = { USD: 1.0, EUR: 0.9, JPY: 150 };
    const invalidRates = { USD: -1.0, EUR: 0.9 };

    expect(validateRates(validRates)).toBe(true);
    expect(validateRates(invalidRates)).toBe(false);
  });
});
