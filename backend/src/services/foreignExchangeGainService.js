const mongoose = require('mongoose');
const Invoice = mongoose.model('Invoice');
const Setting = mongoose.model('Setting');
const { getExchangeRate } = require('./exchangeRateService');

// 汇兑损益记录模型
const FxGainLossRecordSchema = new mongoose.Schema({
  invoice: { type: mongoose.Schema.ObjectId, ref: 'Invoice' },
  client: { type: mongoose.Schema.ObjectId, ref: 'Client' },
  currency: String,
  baseCurrency: String,
  originalAmount: Number,
  originalRate: Number,
  originalAmountInBaseCurrency: Number,
  currentAmount: Number,
  currentRate: Number,
  currentAmountInBaseCurrency: Number,
  gainLoss: Number,
  calculationDate: Date,
  period: String, // 格式: YYYY-MM
  createdAt: { type: Date, default: Date.now }
});

let FxGainLossRecord;
try {
  FxGainLossRecord = mongoose.model('FxGainLossRecord');
} catch {
  FxGainLossRecord = mongoose.model('FxGainLossRecord', FxGainLossRecordSchema);
}

// 计算汇兑损益
const calculateForeignExchangeGain = async (date = new Date()) => {
  try {
    const baseCurrencySetting = await Setting.findOne({ settingKey: 'base_currency' });
    const baseCurrency = baseCurrencySetting ? baseCurrencySetting.settingValue : 'CNY';

    const invoices = await Invoice.find({
      removed: false,
      currency: { $ne: baseCurrency },
      paymentStatus: { $ne: 'paid' }
    }).populate('client');

    const results = [];
    let totalGainLoss = 0;

    for (const invoice of invoices) {
      const remainingAmount = invoice.total - invoice.credit;

      if (remainingAmount <= 0) continue;

      const currentRate = await getExchangeRate(baseCurrency, invoice.currency, date);
      const currentValueInBaseCurrency = remainingAmount * currentRate;

      const originalRate = invoice.totalInBaseCurrency / invoice.total;
      const originalValueInBaseCurrency = remainingAmount * originalRate;

      const gainLoss = currentValueInBaseCurrency - originalValueInBaseCurrency;
      totalGainLoss += gainLoss;

      await Invoice.findByIdAndUpdate(invoice._id, {
        totalInBaseCurrency: invoice.total * currentRate
      });

      results.push({
        invoice: invoice._id,
        client: invoice.client ? invoice.client._id : null,
        currency: invoice.currency,
        baseCurrency,
        originalAmount: remainingAmount,
        originalRate,
        originalAmountInBaseCurrency: originalValueInBaseCurrency,
        currentAmount: remainingAmount,
        currentRate,
        currentAmountInBaseCurrency: currentValueInBaseCurrency,
        gainLoss,
        calculationDate: date,
        period: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      });
    }

    if (results.length > 0) {
      await FxGainLossRecord.insertMany(results);
    }

    return {
      date,
      totalGainLoss,
      baseCurrency,
      details: results
    };
  } catch (error) {
    console.error('Error calculating foreign exchange gain:', error);
    throw error;
  }
};

// 生成汇兑损益调整凭证
const generateFxAdjustmentVoucher = async (date = new Date()) => {
  try {
    const gainLossData = await calculateForeignExchangeGain(date);

    console.log(`Foreign exchange gain/loss adjustment generated for ${date}: ${gainLossData.totalGainLoss} ${gainLossData.baseCurrency}`);

    return gainLossData;
  } catch (error) {
    console.error('Error generating FX adjustment voucher:', error);
    throw error;
  }
};

// 手动触发汇兑损益计算（支持指定月份）
const manualCalculateFxGainLoss = async (year, month) => {
  const targetDate = new Date(year, month - 1, 1);

  const lastDayOfMonth = new Date(year, month, 0).getDate();
  const isEndOfMonth = new Date().getDate() >= lastDayOfMonth;

  const calculationDate = isEndOfMonth ? new Date(year, month, 0, 23, 59, 59) : targetDate;

  return await generateFxAdjustmentVoucher(calculationDate);
};

// 计算历史期间的汇兑损益
const calculateHistoricalPeriods = async (startYear, startMonth, endYear, endMonth) => {
  const results = [];

  let currentYear = startYear;
  let currentMonth = startMonth;

  while (currentYear < endYear || (currentYear === endYear && currentMonth <= endMonth)) {
    const periodDate = new Date(currentYear, currentMonth - 1, 1);
    const lastDayOfMonth = new Date(currentYear, currentMonth, 0);

    const calculationDate = new Date(currentYear, currentMonth - 1, lastDayOfMonth.getDate(), 23, 59, 59);

    try {
      const result = await calculateForeignExchangeGain(calculationDate);
      results.push({
        period: `${currentYear}-${String(currentMonth).padStart(2, '0')}`,
        ...result
      });
    } catch (error) {
      console.error(`Error calculating period ${currentYear}-${currentMonth}:`, error);
    }

    currentMonth++;
    if (currentMonth > 12) {
      currentMonth = 1;
      currentYear++;
    }
  }

  return results;
};

// 获取汇兑损益历史记录
const getFxGainLossHistory = async (options = {}) => {
  const { page = 1, limit = 20, invoiceId, period } = options;

  const query = {};
  if (invoiceId) query.invoice = invoiceId;
  if (period) query.period = period;

  const records = await FxGainLossRecord.find(query)
    .populate('invoice')
    .populate('client')
    .sort({ calculationDate: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  const total = await FxGainLossRecord.countDocuments(query);

  return {
    records,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  };
};

// 获取最新汇率并更新所有未支付发票的本位币金额
const updateAllInvoiceBaseCurrency = async () => {
  try {
    const baseCurrencySetting = await Setting.findOne({ settingKey: 'base_currency' });
    const baseCurrency = baseCurrencySetting ? baseCurrencySetting.settingValue : 'CNY';

    const invoices = await Invoice.find({
      removed: false,
      currency: { $ne: baseCurrency },
      paymentStatus: { $ne: 'paid' }
    });

    let updateCount = 0;

    for (const invoice of invoices) {
      const currentRate = await getExchangeRate(baseCurrency, invoice.currency);
      const newBaseCurrencyAmount = invoice.total * currentRate;

      if (Math.abs(newBaseCurrencyAmount - invoice.totalInBaseCurrency) > 0.001) {
        await Invoice.findByIdAndUpdate(invoice._id, {
          totalInBaseCurrency: newBaseCurrencyAmount
        });
        updateCount++;
      }
    }

    console.log(`Updated ${updateCount} invoices with latest exchange rates`);
    return { updateCount, baseCurrency };
  } catch (error) {
    console.error('Error updating invoice base currency:', error);
    throw error;
  }
};

module.exports = {
  calculateForeignExchangeGain,
  generateFxAdjustmentVoucher,
  manualCalculateFxGainLoss,
  calculateHistoricalPeriods,
  getFxGainLossHistory,
  updateAllInvoiceBaseCurrency
};