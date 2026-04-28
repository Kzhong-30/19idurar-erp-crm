// 货币符号映射表
const currencySymbols = {
  CNY: '¥',
  USD: '$',
  EUR: '€',
  JPY: '¥',
  GBP: '£',
  KRW: '₩',
  INR: '₹',
  RUB: '₽',
  BRL: 'R$',
  CAD: 'C$',
  AUD: 'A$',
  CHF: 'CHF',
  HKD: 'HK$',
  SGD: 'S$',
  THB: '฿',
  MXN: 'MX$',
  IDR: 'Rp',
  MYR: 'RM',
  PHP: '₱',
  VND: '₫',
  ZAR: 'R',
  AED: 'د.إ',
  SAR: '﷼',
  TRY: '₺',
  NZD: 'NZ$',
  SEK: 'kr',
  NOK: 'kr',
  DKK: 'kr',
  PLN: 'zł',
  CZK: 'Kč',
  HUF: 'Ft',
  ILS: '₪',
  CLP: 'CLP$',
  COP: 'COP$',
  PEN: 'S/',
  ARS: 'ARS$',
  UYU: '$U',
  GHS: '₵',
  KES: 'KSh',
  EGP: 'E£',
  NGN: '₦',
  PKR: '₨',
  LKR: '₨',
  IQD: 'ع.د',
  IRR: '﷼',
  QAR: '﷼',
  OMR: '﷼',
  BHD: '.د.ب',
  KWD: 'د.ك',
  BDT: '৳',
  VEF: 'Bs',
  CUP: '₱',
  MXV: 'MXV$',
  USDC: 'USDC$',
  STN: 'Db',
  MZN: 'MT',
  AOA: 'Kz',
  AMD: '֏',
  AZN: '₼',
  BDT: '৳',
  BGN: 'лв',
  BAM: 'KM',
  CDF: 'FC',
  GEL: '₾',
  KZT: '₸',
  MDL: 'L',
  MKD: 'ден',
  RON: 'lei',
  RSD: 'дин',
  UAH: '₴',
  UZS: 'лв',
  XOF: 'CFA',
  XAF: 'FCFA',
};

// 获取货币符号
export const getCurrencySymbol = (currencyCode) => {
  return currencySymbols[currencyCode?.toUpperCase()] || currencyCode || '$';
};

// 获取货币信息
export const getCurrencyInfo = (currencyCode) => {
  const code = currencyCode?.toUpperCase();
  return {
    code: code,
    symbol: currencySymbols[code] || code || '$',
    name: getCurrencyName(code),
  };
};

// 获取货币名称
export const getCurrencyName = (currencyCode) => {
  const currencyNames = {
    CNY: 'Chinese Yuan',
    USD: 'US Dollar',
    EUR: 'Euro',
    JPY: 'Japanese Yen',
    GBP: 'British Pound',
    KRW: 'Korean Won',
    INR: 'Indian Rupee',
    RUB: 'Russian Ruble',
    BRL: 'Brazilian Real',
    CAD: 'Canadian Dollar',
    AUD: 'Australian Dollar',
    CHF: 'Swiss Franc',
    HKD: 'Hong Kong Dollar',
    SGD: 'Singapore Dollar',
    THB: 'Thai Baht',
    MXN: 'Mexican Peso',
  };
  return currencyNames[currencyCode?.toUpperCase()] || currencyCode || 'Unknown Currency';
};

// 格式化货币金额
export const formatCurrency = (amount, currencyCode, options = {}) => {
  const { showSymbol = true, showCode = false, precision = 2 } = options;
  const symbol = getCurrencySymbol(currencyCode);
  const formattedAmount = Number(amount).toFixed(precision);

  let result = '';
  if (showSymbol) {
    result += symbol + ' ';
  }
  result += formattedAmount;
  if (showCode) {
    result += ' ' + currencyCode?.toUpperCase();
  }
  return result;
};

// 所有支持的货币列表
export const currencyList = [
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'KRW', symbol: '₩', name: 'Korean Won' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'RUB', symbol: '₽', name: 'Russian Ruble' },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc' },
  { code: 'HKD', symbol: 'HK$', name: 'Hong Kong Dollar' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
  { code: 'THB', symbol: '฿', name: 'Thai Baht' },
  { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso' },
];

export default {
  getCurrencySymbol,
  getCurrencyInfo,
  getCurrencyName,
  formatCurrency,
  currencyList,
};
