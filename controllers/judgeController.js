const { Case, Hearing } = require('../models');
const { Sequelize, Op } = require('sequelize');

const ALLOWED_CASE_STATUSES = ['Registered', 'Reviewing', 'Ongoing', 'Scheduled', 'Adjourned', 'Closed', 'Dismissed'];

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

exports.updateCaseStatus = async (req, res) => {
  try {
    const { caseId } = req.params;
    const { status } = req.body;
    const judgeId = req.user.userId;
    const judgeUsername = req.user.username;
    const judgeFullName = req.user.full_name;

    if (!status || !ALLOWED_CASE_STATUSES.includes(status)) {
      return res.status(400).json({
        message: 'Invalid status',
        allowedStatuses: ALLOWED_CASE_STATUSES,
      });
    }

    const caseRecord = await Case.findByPk(caseId);
    if (!caseRecord) {
      return res.status(404).json({ message: 'Case not found' });
    }

    const isAssigned = (
      caseRecord.assigned_judge_id === judgeId ||
      caseRecord.judge_name === judgeUsername ||
      (judgeFullName && caseRecord.judge_name === judgeFullName)
    );

    if (!isAssigned) {
      return res.status(403).json({ message: 'You are not assigned to this case.' });
    }

    caseRecord.status = status;
    await caseRecord.save();

    res.json({
      message: 'Case status updated successfully',
      case: {
        case_id: caseRecord.case_id,
        case_number: caseRecord.case_number,
        status: caseRecord.status,
      },
    });
  } catch (error) {
    console.error('Judge update case status error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
