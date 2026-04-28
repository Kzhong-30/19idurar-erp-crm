const cron = require('node-cron');
const { fetchExchangeRates } = require('./exchangeRateService');
const { generateFxAdjustmentVoucher } = require('./foreignExchangeGainService');

// 初始化定时任务
const initScheduler = () => {
  // 每天凌晨 1 点更新汇率
  cron.schedule('0 1 * * *', async () => {
    console.log('Running daily exchange rate update...');
    try {
      await fetchExchangeRates();
      console.log('Exchange rate update completed successfully');
    } catch (error) {
      console.error('Error updating exchange rates:', error);
    }
  });

  // 每月最后一天计算汇兑损益
  cron.schedule('59 23 28-31 * *', async () => {
    const today = new Date();
    // 检查是否是当月最后一天
    if (today.getDate() === new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()) {
      console.log('Running monthly foreign exchange gain/loss calculation...');
      try {
        await generateFxAdjustmentVoucher();
        console.log('Foreign exchange gain/loss calculation completed successfully');
      } catch (error) {
        console.error('Error calculating foreign exchange gain/loss:', error);
      }
    }
  });

  console.log('Scheduler initialized successfully');
};

module.exports = {
  initScheduler
};