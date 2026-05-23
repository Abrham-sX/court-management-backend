const { Judgment, Case, Document, Hearing, User, Complaint } = require('../models');
const { Op } = require('sequelize');

// Get judgment for a case (if any)
exports.getJudgment = async (req, res) => {
  try {
    const { caseId } = req.params;
    const judgment = await Judgment.findOne({ where: { case_id: caseId } });
    res.json(judgment || null);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// Create or update judgment
exports.saveJudgment = async (req, res) => {
  try {
    const { caseId } = req.params;
    const { judgment_text, final_status } = req.body;
    const judgeId = req.user.userId;

    // Verify judge is assigned to this case (by id or by name)
    const judgeUsername = req.user.username;
    const judgeFullName = req.user.full_name;
    const caseRecord = await Case.findByPk(caseId);
    const isAssigned = caseRecord && (
      caseRecord.assigned_judge_id === judgeId ||
      caseRecord.judge_name === judgeUsername ||
      (judgeFullName && caseRecord.judge_name === judgeFullName)
    );
    if (!isAssigned) {
      return res.status(403).json({ message: 'You are not assigned to this case.' });
    }

    // Upsert judgment
    const [judgment, created] = await Judgment.upsert({
      case_id: parseInt(caseId),
      judge_id: judgeId,
      judgment_text,
      final_status: final_status || null,
      judgment_date: new Date(),
    }, { returning: true });

    res.json({ message: created ? 'Judgment saved' : 'Judgment updated', judgment });
  } catch (error) {
    console.error('Save judgment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get case details for judge (only if assigned)
exports.getCaseForJudge = async (req, res) => {
  try {
    const { caseIdOrNumber } = req.params;
    const judgeId = req.user.userId;
    const judgeUsername = req.user.username;
    const judgeFullName = req.user.full_name;

    // Lookup by case_number or case_id
    const caseWhere = isNaN(caseIdOrNumber)
      ? { case_number: caseIdOrNumber }
      : { case_id: parseInt(caseIdOrNumber) };

    // Judge match: by assigned_judge_id OR judge_name (username or full name)
    const judgeWhere = {
      [Op.or]: [
        { assigned_judge_id: judgeId },
        { judge_name: judgeUsername },
        ...(judgeFullName ? [{ judge_name: judgeFullName }] : []),
      ],
    };

    const caseData = await Case.findOne({
      where: { ...caseWhere, ...judgeWhere },
      include: [
        { model: Document, attributes: ['document_id', 'file_name', 'file_type', 'evidence_type', 'description', 'upload_date'] },
        { model: Hearing, attributes: ['hearing_id', 'hearing_date', 'hearing_time', 'status', 'notes'] },
        { model: Judgment, attributes: ['judgment_id', 'judgment_text', 'judgment_date', 'final_status'] },
        { model: User, as: 'judge', attributes: ['full_name'] },
        { model: Complaint, attributes: ['complaint_id', 'complaint_text', 'date', 'status', 'user_id'] },
      ],
    });

    if (!caseData) {
      return res.status(404).json({ message: 'Case not found or not assigned to you.' });
    }

    res.json(caseData);
  } catch (error) {
    console.error('Get case for judge error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};