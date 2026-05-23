const { Case } = require('../models');
const { Sequelize, Op } = require('sequelize');

exports.getStats = async (req, res) => {
  try {
    const lawyerId = req.user.userId;
    const lawyerUsername = req.user.username;
    const lawyerFullName = req.user.full_name;

    const lawyerWhere = {
      [Op.or]: [
        { lawyer_id: lawyerId },
        { lawyer_name: lawyerUsername },
        ...(lawyerFullName ? [{ lawyer_name: lawyerFullName }] : [])
      ]
    };

    const totalCases = await Case.count({ where: lawyerWhere });
    const activeCases = await Case.count({
      where: {
        ...lawyerWhere,
        status: { [Op.ne]: 'Closed' }
      }
    });
    const closedCases = await Case.count({
      where: {
        ...lawyerWhere,
        status: 'Closed'
      }
    });

    const casesByStatus = await Case.findAll({
      attributes: ['status', [Sequelize.fn('COUNT', Sequelize.col('status')), 'value']],
      where: lawyerWhere,
      group: ['status'],
      raw: true,
    });

    const statusData = casesByStatus.map(item => ({
      name: item.status,
      value: parseInt(item.value),
    }));

    res.json({
      totalCases,
      activeCases,
      closedCases,
      casesByStatus: statusData,
    });
  } catch (error) {
    console.error('Lawyer stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getCases = async (req, res) => {
  try {
    const lawyerId = req.user.userId;
    const lawyerUsername = req.user.username;
    const lawyerFullName = req.user.full_name;

    const cases = await Case.findAll({
      where: {
        [Op.or]: [
          { lawyer_id: lawyerId },
          { lawyer_name: lawyerUsername },
          ...(lawyerFullName ? [{ lawyer_name: lawyerFullName }] : [])
        ]
      },
      order: [['filing_date', 'DESC']],
    });
    res.json(cases);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};