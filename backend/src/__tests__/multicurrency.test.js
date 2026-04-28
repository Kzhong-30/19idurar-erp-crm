describe('Multi-Currency Functionality Tests', () => {
  describe('Currency Symbol Utilities', () => {
    const currencySymbols = {
      CNY: '¥',
      USD: '$',
      EUR: '€',
      JPY: '¥',
      GBP: '£',
      KRW: '₩',
      INR: '₹',
    };

    const getCurrencySymbol = (currencyCode) => {
      return currencySymbols[currencyCode?.toUpperCase()] || currencyCode || '$';
    };

    it('should return correct symbol for CNY', () => {
      expect(getCurrencySymbol('CNY')).toBe('¥');
    });

    it('should return correct symbol for USD', () => {
      expect(getCurrencySymbol('USD')).toBe('$');
    });

    it('should return correct symbol for EUR', () => {
      expect(getCurrencySymbol('EUR')).toBe('€');
    });

    it('should return correct symbol for JPY', () => {
      expect(getCurrencySymbol('JPY')).toBe('¥');
    });

    it('should handle lowercase currency codes', () => {
      expect(getCurrencySymbol('usd')).toBe('$');
    });

    it('should return currency code if symbol not found', () => {
      expect(getCurrencySymbol('XYZ')).toBe('XYZ');
    });

    it('should handle null/undefined currency codes', () => {
      expect(getCurrencySymbol(null)).toBe('$');
      expect(getCurrencySymbol(undefined)).toBe('$');
    });
  });

  describe('Exchange Rate Cross Calculation', () => {
    const calculateCrossRate = (rates, from, to) => {
      if (from === to) return 1;
      const fromRate = rates[from] || 1;
      const toRate = rates[to] || 1;
      if (fromRate === 0) return 0;
      return toRate / fromRate;
    };

    const rates = {
      CNY: 1,
      USD: 7.2,
      EUR: 7.8,
      JPY: 110,
    };

    it('should return 1 when currencies are the same', () => {
      expect(calculateCrossRate(rates, 'CNY', 'CNY')).toBe(1);
      expect(calculateCrossRate(rates, 'USD', 'USD')).toBe(1);
    });

    it('should calculate CNY to USD correctly', () => {
      expect(calculateCrossRate(rates, 'CNY', 'USD')).toBeCloseTo(7.2, 2);
    });

    it('should calculate USD to CNY correctly', () => {
      expect(calculateCrossRate(rates, 'USD', 'CNY')).toBeCloseTo(0.139, 2);
    });

    it('should calculate USD to EUR correctly', () => {
      expect(calculateCrossRate(rates, 'USD', 'EUR')).toBeCloseTo(1.083, 2);
    });

    it('should calculate EUR to USD correctly', () => {
      expect(calculateCrossRate(rates, 'EUR', 'USD')).toBeCloseTo(0.923, 2);
    });

    it('should calculate USD to JPY correctly', () => {
      expect(calculateCrossRate(rates, 'USD', 'JPY')).toBeCloseTo(15.278, 2);
    });

    it('should handle unknown currencies with fallback', () => {
      expect(calculateCrossRate(rates, 'UNKNOWN', 'USD')).toBeCloseTo(7.2, 2);
      expect(calculateCrossRate(rates, 'USD', 'UNKNOWN')).toBeCloseTo(0.139, 2);
    });
  });

  describe('Exchange Rate Validation', () => {
    const validateRates = (rates) => {
      for (const [currency, rate] of Object.entries(rates)) {
        if (rate <= 0 || rate > 1000000) {
          return false;
        }
      }
      return true;
    };

    it('should validate correct rates', () => {
      expect(validateRates({ USD: 1.0, EUR: 0.9 })).toBe(true);
      expect(validateRates({ JPY: 150, CNY: 1 })).toBe(true);
    });

    it('should reject negative rates', () => {
      expect(validateRates({ USD: -1.0 })).toBe(false);
    });

    it('should reject extremely large rates', () => {
      expect(validateRates({ USD: 1000001 })).toBe(false);
    });

    it('should reject zero rates', () => {
      expect(validateRates({ USD: 0 })).toBe(false);
    });
  });

  describe('FX Gain/Loss Calculation', () => {
    const calculateGainLoss = (originalAmount, originalRate, currentRate) => {
      const originalValue = originalAmount * originalRate;
      const currentValue = originalAmount * currentRate;
      return currentValue - originalValue;
    };

    it('should calculate positive gain correctly', () => {
      const gain = calculateGainLoss(1000, 7.2, 7.3);
      expect(gain).toBe(100);
      expect(gain).toBeGreaterThan(0);
    });

    it('should calculate negative loss correctly', () => {
      const loss = calculateGainLoss(1000, 7.3, 7.2);
      expect(loss).toBe(-100);
      expect(loss).toBeLessThan(0);
    });

    it('should calculate zero when rates are equal', () => {
      const result = calculateGainLoss(1000, 7.2, 7.2);
      expect(result).toBe(0);
    });

    it('should handle decimal amounts correctly', () => {
      const gain = calculateGainLoss(1234.56, 7.2, 7.25);
      expect(gain).toBeCloseTo(61.73, 1);
    });
  });

  describe('Period Formatting', () => {
    const formatPeriod = (date) => {
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    };

    it('should format March correctly', () => {
      const date = new Date(2024, 2, 15);
      expect(formatPeriod(date)).toBe('2024-03');
    });

    it('should format December correctly', () => {
      const date = new Date(2024, 11, 31);
      expect(formatPeriod(date)).toBe('2024-12');
    });

    it('should pad single digit months', () => {
      const date = new Date(2024, 0, 1);
      expect(formatPeriod(date)).toBe('2024-01');
    });

    it('should handle year boundary', () => {
      const date = new Date(2025, 0, 1);
      expect(formatPeriod(date)).toBe('2025-01');
    });
  });

  describe('Currency Code Validation', () => {
    const currencyList = ['CNY', 'USD', 'EUR', 'JPY', 'GBP', 'KRW'];

    const isValidCurrency = (code) => {
      return currencyList.includes(code?.toUpperCase());
    };

    it('should validate known currencies', () => {
      expect(isValidCurrency('CNY')).toBe(true);
      expect(isValidCurrency('USD')).toBe(true);
      expect(isValidCurrency('EUR')).toBe(true);
    });

    it('should reject unknown currencies', () => {
      expect(isValidCurrency('XYZ')).toBe(false);
      expect(isValidCurrency('ABC')).toBe(false);
    });

    it('should handle lowercase currencies', () => {
      expect(isValidCurrency('cny')).toBe(true);
      expect(isValidCurrency('usd')).toBe(true);
    });

    it('should handle null/undefined', () => {
      expect(isValidCurrency(null)).toBe(false);
      expect(isValidCurrency(undefined)).toBe(false);
    });
  });

  describe('Money Formatting', () => {
    const formatMoney = (amount, symbol, position = 'before') => {
      const formatted = Number(amount).toFixed(2);
      return position === 'before' ? `${symbol}${formatted}` : `${formatted}${symbol}`;
    };

    it('should format with symbol before', () => {
      expect(formatMoney(1234.56, '$', 'before')).toBe('$1234.56');
    });

    it('should format with symbol after', () => {
      expect(formatMoney(1234.56, '€', 'after')).toBe('1234.56€');
    });

    it('should handle zero correctly', () => {
      expect(formatMoney(0, '$')).toBe('$0.00');
    });

    it('should round to 2 decimal places', () => {
      expect(formatMoney(123.456, '$')).toBe('$123.46');
    });
  });

  describe('Invoice Base Currency Calculation', () => {
    const calculateBaseCurrencyAmount = (amount, exchangeRate) => {
      return amount * exchangeRate;
    };

    it('should calculate CNY amount correctly', () => {
      expect(calculateBaseCurrencyAmount(1000, 1)).toBe(1000);
    });

    it('should calculate USD to CNY correctly', () => {
      expect(calculateBaseCurrencyAmount(1000, 7.2)).toBe(7200);
    });

    it('should calculate EUR to CNY correctly', () => {
      expect(calculateBaseCurrencyAmount(1000, 7.8)).toBe(7800);
    });

    it('should handle decimal amounts', () => {
      expect(calculateBaseCurrencyAmount(1234.56, 7.2)).toBeCloseTo(8888.83, 1);
    });
  });

  describe('Payment Amount in Base Currency', () => {
    const calculatePaymentBaseAmount = (
      paymentAmount,
      paymentCurrencyRate,
      baseCurrencyRate = 1
    ) => {
      if (baseCurrencyRate === 0) return 0;
      return paymentAmount * (paymentCurrencyRate / baseCurrencyRate);
    };

    it('should calculate same currency payment', () => {
      expect(calculatePaymentBaseAmount(1000, 1, 1)).toBe(1000);
    });

    it('should calculate foreign currency payment', () => {
      expect(calculatePaymentBaseAmount(1000, 7.2, 1)).toBe(7200);
    });

    it('should handle zero base rate', () => {
      expect(calculatePaymentBaseAmount(1000, 7.2, 0)).toBe(0);
    });
  });
});
