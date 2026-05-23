const { Case, Hearing } = require('../models');
const { Sequelize, Op } = require('sequelize');

exports.getStats = async (req, res) => {
  try {
    const judgeId = req.user.userId;
    const judgeUsername = req.user.username;
    const judgeFullName = req.user.full_name;

    const judgeWhere = {
      [Op.or]: [
        { assigned_judge_id: judgeId },
        { judge_name: judgeUsername },
        ...(judgeFullName ? [{ judge_name: judgeFullName }] : [])
      ]
    };

    const totalCases = await Case.count({ where: judgeWhere });

    const pendingJudgments = await Case.count({
      where: {
        ...judgeWhere,
        status: { [Op.ne]: 'Closed' },
      },
    });

    const hearingsToday = await Hearing.count({
      where: Sequelize.where(
        Sequelize.fn('DATE', Sequelize.col('hearing_date')),
        Sequelize.literal('CURRENT_DATE')
      ),
      include: [{
        model: Case,
        where: judgeWhere
      }],
    });

    // Cases by status for this judge
    const casesByStatus = await Case.findAll({
      attributes: ['status', [Sequelize.fn('COUNT', Sequelize.col('status')), 'value']],
      where: judgeWhere,
      group: ['status'],
      raw: true,
    });

    const statusData = casesByStatus.map(item => ({
      name: item.status,
      value: parseInt(item.value),
    }));

    res.json({
      totalCases,
      pendingJudgments,
      hearingsToday,
      casesByStatus: statusData,
    });
  } catch (error) {
    console.error('Judge stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getCases = async (req, res) => {
  try {
    const judgeId = req.user.userId;
    const judgeUsername = req.user.username;
    const judgeFullName = req.user.full_name;

    const cases = await Case.findAll({
      where: {
        [Op.or]: [
          { assigned_judge_id: judgeId },
          { judge_name: judgeUsername },
          ...(judgeFullName ? [{ judge_name: judgeFullName }] : [])
        ]
      },
      include: [{ model: Hearing }],   // no alias — matches Case.hasMany(Hearing)
      order: [['filing_date', 'DESC']],
    });

    // Compute next_hearing from included Hearings array
    const result = cases.map(c => {
      const plain = c.toJSON();
      const scheduled = (plain.Hearings || [])
        .filter(h => h.status === 'Scheduled')
        .sort((a, b) => new Date(a.hearing_date) - new Date(b.hearing_date));
      plain.next_hearing = scheduled.length
        ? `${scheduled[0].hearing_date} ${scheduled[0].hearing_time}`
        : null;
      return plain;
    });

    res.json(result);
  } catch (error) {
    console.error('Judge cases error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};