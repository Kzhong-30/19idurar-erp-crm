import currency from 'currency.js';

import { useSelector } from 'react-redux';
import storePersist from '@/redux/storePersist';

import { selectMoneyFormat } from '@/redux/settings/selectors';
import { getCurrencySymbol } from '@/utils/currencySymbols';

const useMoney = () => {
  const money_format_settings = useSelector(selectMoneyFormat);

  const money_format_state = money_format_settings
    ? money_format_settings
    : storePersist.get('settings')?.money_format_settings;

  const getCurrencySymbolForCode = (currencyCode) => {
    if (!currencyCode) return money_format_state?.currency_symbol || '$';
    return getCurrencySymbol(currencyCode);
  };

  function currencyFormat({ amount, currency_code = money_format_state?.currency_code }) {
    return currency(amount).dollars() > 0 || !money_format_state?.zero_format
      ? currency(amount, {
          separator: money_format_state?.thousand_sep,
          decimal: money_format_state?.decimal_sep,
          symbol: '',
          precision: money_format_state?.cent_precision,
        }).format()
      : 0 +
          currency(amount, {
            separator: money_format_state?.thousand_sep,
            decimal: money_format_state?.decimal_sep,
            symbol: '',
            precision: money_format_state?.cent_precision,
          }).format();
  }

  function moneyFormatter({ amount = 0, currency_code = money_format_state?.currency_code }) {
    const symbol = getCurrencySymbolForCode(currency_code);
    const position = money_format_state?.currency_position || 'before';
    const formattedAmount = currencyFormat({ amount, currency_code });

    return position === 'before' ? symbol + ' ' + formattedAmount : formattedAmount + ' ' + symbol;
  }

  function amountFormatter({ amount = 0, currency_code = money_format_state?.currency_code }) {
    return currencyFormat({ amount: amount, currency_code });
  }

  function moneyRowFormatter({ amount = 0, currency_code = money_format_state?.currency_code }) {
    const symbol = getCurrencySymbolForCode(currency_code);
    const position = money_format_state?.currency_position || 'before';
    const formattedAmount = currencyFormat({ amount, currency_code });

    return {
      props: {
        style: {
          textAlign: 'right',
          whiteSpace: 'nowrap',
          direction: 'ltr',
        },
      },
      children: (
        <>
          {position === 'before' ? symbol + ' ' + formattedAmount : formattedAmount + ' ' + symbol}
        </>
      ),
    };
  }

  return {
    moneyRowFormatter,
    moneyFormatter,
    amountFormatter,
    currency_symbol: money_format_state?.currency_symbol,
    currency_code: money_format_state?.currency_code,
    currency_position: money_format_state?.currency_position,
    decimal_sep: money_format_state?.decimal_sep,
    thousand_sep: money_format_state?.thousand_sep,
    cent_precision: money_format_state?.cent_precision,
    zero_format: money_format_state?.zero_format,
    getCurrencySymbol: getCurrencySymbolForCode,
  };
};

export default useMoney;
