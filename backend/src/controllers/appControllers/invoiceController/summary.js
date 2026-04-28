const mongoose = require('mongoose');
const moment = require('moment');

const Model = mongoose.model('Invoice');
const Setting = mongoose.model('Setting');

const { loadSettings } = require('@/middlewares/settings');

const summary = async (req, res) => {
  let defaultType = 'month';

  const { type, currency, startDate: startDateParam, endDate: endDateParam, clientId } = req.query;

  const settings = await loadSettings();

  if (type) {
    if (['week', 'month', 'year'].includes(type)) {
      defaultType = type;
    } else {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Invalid type',
      });
    }
  }

  const currentDate = moment();
  let startDate = startDateParam
    ? moment(startDateParam)
    : currentDate.clone().startOf(defaultType);
  let endDate = endDateParam ? moment(endDateParam) : currentDate.clone().endOf(defaultType);

  // 获取本位币设置
  const baseCurrencySetting = await Setting.findOne({ settingKey: 'base_currency' });
  const baseCurrency = baseCurrencySetting ? baseCurrencySetting.settingValue : 'CNY';

  const statuses = ['draft', 'pending', 'overdue', 'paid', 'unpaid', 'partially'];

  // 构建基础匹配条件
  const baseMatch = {
    removed: false,
    date: {
      $gte: startDate.toDate(),
      $lte: endDate.toDate(),
    },
  };

  // 添加币种筛选
  if (currency && currency !== 'all') {
    baseMatch.currency = currency;
  }

  // 添加客户筛选
  if (clientId) {
    baseMatch.client = mongoose.Types.ObjectId(clientId);
  }

  const response = await Model.aggregate([
    {
      $match: baseMatch,
    },
    {
      $facet: {
        totalInvoice: [
          {
            $group: {
              _id: null,
              total: {
                $sum: '$total',
              },
              totalInBaseCurrency: {
                $sum: '$totalInBaseCurrency',
              },
              count: {
                $sum: 1,
              },
            },
          },
          {
            $project: {
              _id: 0,
              total: '$total',
              totalInBaseCurrency: '$totalInBaseCurrency',
              count: '$count',
            },
          },
        ],
        totalByCurrency: [
          {
            $group: {
              _id: '$currency',
              total: {
                $sum: '$total',
              },
              totalInBaseCurrency: {
                $sum: '$totalInBaseCurrency',
              },
              count: {
                $sum: 1,
              },
            },
          },
          {
            $project: {
              _id: 0,
              currency: '$_id',
              total: '$total',
              totalInBaseCurrency: '$totalInBaseCurrency',
              count: '$count',
            },
          },
          {
            $sort: {
              total: -1,
            },
          },
        ],
        statusCounts: [
          {
            $group: {
              _id: '$status',
              count: {
                $sum: 1,
              },
            },
          },
          {
            $project: {
              _id: 0,
              status: '$_id',
              count: '$count',
            },
          },
        ],
        paymentStatusCounts: [
          {
            $group: {
              _id: '$paymentStatus',
              count: {
                $sum: 1,
              },
            },
          },
          {
            $project: {
              _id: 0,
              status: '$_id',
              count: '$count',
            },
          },
        ],
        overdueCounts: [
          {
            $match: {
              expiredDate: {
                $lt: new Date(),
              },
            },
          },
          {
            $group: {
              _id: '$status',
              count: {
                $sum: 1,
              },
            },
          },
          {
            $project: {
              _id: 0,
              status: '$_id',
              count: '$count',
            },
          },
        ],
        byClient: [
          {
            $group: {
              _id: '$client',
              total: {
                $sum: '$total',
              },
              totalInBaseCurrency: {
                $sum: '$totalInBaseCurrency',
              },
              count: {
                $sum: 1,
              },
            },
          },
          {
            $lookup: {
              from: 'clients',
              localField: '_id',
              foreignField: '_id',
              as: 'clientInfo',
            },
          },
          {
            $unwind: {
              path: '$clientInfo',
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $project: {
              _id: 0,
              clientId: '$_id',
              clientName: '$clientInfo.name',
              total: 1,
              totalInBaseCurrency: 1,
              count: 1,
            },
          },
          {
            $sort: {
              total: -1,
            },
          },
        ],
      },
    },
  ]);

  let result = [];

  const totalInvoices = response[0].totalInvoice ? response[0].totalInvoice[0] : 0;
  const statusResult = response[0].statusCounts || [];
  const paymentStatusResult = response[0].paymentStatusCounts || [];
  const overdueResult = response[0].overdueCounts || [];

  const statusResultMap = statusResult.map((item) => {
    return {
      ...item,
      percentage:
        totalInvoices.count > 0 ? Math.round((item.count / totalInvoices.count) * 100) : 0,
    };
  });

  const paymentStatusResultMap = paymentStatusResult.map((item) => {
    return {
      ...item,
      percentage:
        totalInvoices.count > 0 ? Math.round((item.count / totalInvoices.count) * 100) : 0,
    };
  });

  const overdueResultMap = overdueResult.map((item) => {
    return {
      status: 'overdue',
      count: item.count,
      percentage:
        totalInvoices.count > 0 ? Math.round((item.count / totalInvoices.count) * 100) : 0,
    };
  });

  statuses.forEach((status) => {
    const found = [...paymentStatusResultMap, ...statusResultMap, ...overdueResultMap].find(
      (item) => item.status === status
    );
    if (found) {
      result.push(found);
    }
  });

  // 按客户和币种分别统计未付款
  const unpaidMatch = {
    removed: false,
    date: {
      $gte: startDate.toDate(),
      $lte: endDate.toDate(),
    },
    paymentStatus: {
      $in: ['unpaid', 'partially'],
    },
  };

  if (currency && currency !== 'all') {
    unpaidMatch.currency = currency;
  }

  if (clientId) {
    unpaidMatch.client = mongoose.Types.ObjectId(clientId);
  }

  const unpaid = await Model.aggregate([
    {
      $match: unpaidMatch,
    },
    {
      $group: {
        _id: null,
        total_amount: {
          $sum: {
            $subtract: ['$total', '$credit'],
          },
        },
        total_amount_in_base_currency: {
          $sum: {
            $multiply: [
              { $subtract: ['$total', '$credit'] },
              { $divide: ['$totalInBaseCurrency', '$total'] },
            ],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        total_amount: '$total_amount',
        total_amount_in_base_currency: '$total_amount_in_base_currency',
      },
    },
  ]);

  const totalByCurrency = response[0].totalByCurrency || [];
  const byClient = response[0].byClient || [];

  const finalResult = {
    total: totalInvoices?.total || 0,
    totalInBaseCurrency: totalInvoices?.totalInBaseCurrency || 0,
    total_undue: unpaid.length > 0 ? unpaid[0].total_amount : 0,
    total_undue_in_base_currency: unpaid.length > 0 ? unpaid[0].total_amount_in_base_currency : 0,
    type,
    baseCurrency,
    period: {
      start: startDate.format('YYYY-MM-DD'),
      end: endDate.format('YYYY-MM-DD'),
    },
    performance: result,
    totalByCurrency,
    byClient,
    currencyFilter: currency || 'all',
  };

  return res.status(200).json({
    success: true,
    result: finalResult,
    message: `Successfully found all invoices for the last ${defaultType}`,
  });
};

module.exports = summary;
