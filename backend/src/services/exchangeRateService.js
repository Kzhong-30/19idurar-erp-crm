const axios = require('axios');
const ExchangeRate = require('../models/appModels/ExchangeRate');
const Setting = require('../models/coreModels/Setting');

// 汇率缓存
let rateCache = {
  data: {},
  lastUpdate: null
};

// API列表（按优先级排序）
const EXCHANGE_RATE_APIS = [
  {
    name: 'Open Exchange Rates',
    url: 'https://openexchangerates.org/api/latest.json',
    requiresKey: true,
    timeout: 5000
  },
  {
    name: 'Exchange Rate API',
    url: 'https://api.exchangerate-api.com/v4/latest',
    requiresKey: false,
    timeout: 5000
  }
];

// Mock汇率数据（作为最后的备用方案）
const FALLBACK_MOCK_RATES = {
  USD: 0.138,
  EUR: 0.127,
  JPY: 20.0,
  CNY: 1.0
};

// 验证汇率数据是否合理
const validateRates = (rates, baseCurrency) => {
  const baseRate = rates[baseCurrency] || 1;
  for (const [currency, rate] of Object.entries(rates)) {
    if (rate <= 0 || rate > 1000000) {
      console.warn(`Invalid rate detected: ${currency} = ${rate}`);
      return false;
    }
  }
  return true;
};

// 从API获取汇率数据
const fetchFromApi = async (apiConfig, baseCurrency, apiKey = null) => {
  let url;

  if (apiConfig.requiresKey && apiKey) {
    url = `${apiConfig.url}?app_id=${apiKey}&base=${baseCurrency}`;
  } else if (!apiConfig.requiresKey) {
    url = `${apiConfig.url}/${baseCurrency}`;
  } else {
    return null;
  }

  try {
    const response = await axios.get(url, {
      timeout: apiConfig.timeout,
      headers: {
        'Accept': 'application/json'
      }
    });

    if (response.data && response.data.rates) {
      return response.data.rates;
    } else if (response.data && typeof response.data === 'object') {
      return response.data;
    }

    return null;
  } catch (error) {
    console.warn(`Failed to fetch from ${apiConfig.name}:`, error.message);
    return null;
  }
};

// 主函数：从Open Exchange Rates API获取汇率数据
const fetchExchangeRates = async () => {
  try {
    const baseCurrencySetting = await Setting.findOne({ settingKey: 'base_currency' });
    const secondaryCurrenciesSetting = await Setting.findOne({ settingKey: 'secondary_currencies' });
    const apiKeySetting = await Setting.findOne({ settingKey: 'exchange_rate_api_key' });

    if (!baseCurrencySetting || !secondaryCurrenciesSetting) {
      console.error('Currency settings not found');
      return updateFallbackRates();
    }

    const baseCurrency = baseCurrencySetting.settingValue;
    const secondaryCurrencies = secondaryCurrenciesSetting.settingValue;
    const apiKey = apiKeySetting ? apiKeySetting.settingValue : '';

    let rates = null;
    let success = false;

    // 尝试从各个API获取汇率
    for (const api of EXCHANGE_RATE_APIS) {
      if (api.requiresKey && !apiKey) continue;

      rates = await fetchFromApi(api, baseCurrency, apiKey);

      if (rates && validateRates(rates, baseCurrency)) {
        console.log(`Successfully fetched rates from ${api.name}`);
        success = true;
        break;
      }
    }

    // 如果所有API都失败，使用上次的缓存数据或fallback数据
    if (!success) {
      console.warn('All API sources failed, using fallback data');
      rates = await getLastKnownRates(baseCurrency) || FALLBACK_MOCK_RATES;
    }

    // 更新汇率数据
    const updatePromises = secondaryCurrencies.map(async (currency) => {
      let rate = rates[currency];

      if (!rate || rate <= 0) {
        rate = calculateCrossRate(rates, baseCurrency, currency);
      }

      if (rate && rate > 0) {
        await ExchangeRate.findOneAndUpdate(
          { baseCurrency, targetCurrency: currency },
          {
            rate: rate,
            date: new Date(),
            updated: new Date()
          },
          { upsert: true, new: true }
        );
      }
    });

    await Promise.all(updatePromises);

    // 更新缓存
    rateCache = {
      data: rates,
      lastUpdate: new Date()
    };

    console.log('Exchange rates updated successfully');
  } catch (error) {
    console.error('Error fetching exchange rates:', error);
    await updateFallbackRates();
  }
};

// 获取上次保存的汇率数据
const getLastKnownRates = async (baseCurrency) => {
  try {
    const rates = await ExchangeRate.find({ baseCurrency });
    if (rates && rates.length > 0) {
      const rateMap = {};
      rates.forEach(r => {
        rateMap[r.targetCurrency] = r.rate;
      });
      rateMap[baseCurrency] = 1;
      return rateMap;
    }
  } catch (error) {
    console.error('Error getting last known rates:', error);
  }
  return null;
};

// 使用fallback数据更新汇率
const updateFallbackRates = async () => {
  try {
    const baseCurrencySetting = await Setting.findOne({ settingKey: 'base_currency' });
    const secondaryCurrenciesSetting = await Setting.findOne({ settingKey: 'secondary_currencies' });

    if (!baseCurrencySetting || !secondaryCurrenciesSetting) {
      return;
    }

    const baseCurrency = baseCurrencySetting.settingValue;
    const secondaryCurrencies = secondaryCurrenciesSetting.settingValue;

    for (const currency of secondaryCurrencies) {
      const rate = FALLBACK_MOCK_RATES[currency] || calculateCrossRate(FALLBACK_MOCK_RATES, baseCurrency, currency);

      if (rate && rate > 0) {
        await ExchangeRate.findOneAndUpdate(
          { baseCurrency, targetCurrency: currency },
          {
            rate: rate,
            date: new Date(),
            updated: new Date()
          },
          { upsert: true, new: true }
        );
      }
    }

    console.log('Fallback exchange rates updated');
  } catch (error) {
    console.error('Error updating fallback rates:', error);
  }
};

// 计算交叉汇率
const calculateCrossRate = (rates, fromCurrency, toCurrency) => {
  if (fromCurrency === toCurrency) return 1;

  const fromRate = rates[fromCurrency] || 1;
  const toRate = rates[toCurrency] || 1;

  if (fromRate === 0) return 0;

  return toRate / fromRate;
};

// 获取特定日期的汇率
const getExchangeRate = async (baseCurrency, targetCurrency, date = new Date()) => {
  try {
    // 首先尝试从缓存获取
    if (rateCache.data && rateCache.data[targetCurrency]) {
      return rateCache.data[targetCurrency];
    }

    // 查找最接近指定日期的汇率
    const rate = await ExchangeRate.findOne(
      {
        baseCurrency,
        targetCurrency,
        date: { $lte: date }
      },
      {},
      {
        sort: { date: -1 }
      }
    );

    if (rate) {
      return rate.rate;
    }

    // 如果没有找到，返回计算的交叉汇率
    const lastKnownRates = await getLastKnownRates(baseCurrency);
    if (lastKnownRates && lastKnownRates[targetCurrency]) {
      return lastKnownRates[targetCurrency];
    }

    // 使用fallback数据
    return FALLBACK_MOCK_RATES[targetCurrency] || 1;
  } catch (error) {
    console.error('Error getting exchange rate:', error);
    return FALLBACK_MOCK_RATES[targetCurrency] || 1;
  }
};

// 手动触发汇率更新（供API调用）
const manualUpdateRates = async () => {
  console.log('Manual exchange rate update triggered');
  await fetchExchangeRates();
};

// 获取当前汇率状态
const getRateStatus = async () => {
  const baseCurrencySetting = await Setting.findOne({ settingKey: 'base_currency' });
  const baseCurrency = baseCurrencySetting ? baseCurrencySetting.settingValue : 'CNY';

  const rates = await ExchangeRate.find({ baseCurrency });

  return {
    baseCurrency,
    rates: rates.map(r => ({
      currency: r.targetCurrency,
      rate: r.rate,
      date: r.date,
      updated: r.updated
    })),
    cacheStatus: rateCache.lastUpdate ? {
      lastUpdate: rateCache.lastUpdate,
      age: Date.now() - rateCache.lastUpdate.getTime()
    } : null
  };
};

module.exports = {
  fetchExchangeRates,
  getExchangeRate,
  manualUpdateRates,
  getRateStatus
};