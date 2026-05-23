const { Case, User, Hearing, Document, Complaint, sequelize } = require('../models');
const { Op } = require('sequelize');

// Register a new case
exports.registerCase = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { case_number, case_type, plaintiff_name, defendant_name, description, assigned_judge_id, lawyer_id, lawyer_name, judge_name, case_user_name, hearing_date, hearing_time, hearing_notes } = req.body;

    if (!case_type || !plaintiff_name || !defendant_name || !case_number) {
      if (transaction) await transaction.rollback();
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const newCase = await Case.create({
      case_number,
      case_type,
      plaintiff_name,
      defendant_name,
      description,
      status: 'Registered',
      assigned_judge_id: assigned_judge_id || null,
      lawyer_id: lawyer_id || null,
      lawyer_name: lawyer_name || null,
      judge_name: judge_name || null,
      case_user_name: case_user_name || null,
    }, { transaction });

    // If a file was uploaded, create a Document entry
    if (req.file) {
      await Document.create({
        case_id: newCase.case_id,
        file_name: req.file.originalname,
        file_path: `uploads/${req.file.filename}`,
        file_type: req.file.mimetype,
        file_size: req.file.size,
        uploaded_by: req.user.user_id,
        evidence_type: 'document',
        upload_date: new Date(),
      }, { transaction });
    }

    let hearing = null;
    const hasHearingRequest = hearing_date || hearing_time || hearing_notes;
    if (hasHearingRequest) {
      if (!hearing_date || !hearing_time) {
        if (transaction) await transaction.rollback();
        return res.status(400).json({ message: 'Hearing date and time are required when scheduling a hearing' });
      }

      if (!newCase.assigned_judge_id) {
        if (transaction) await transaction.rollback();
        return res.status(400).json({ message: 'Please assign a judge before scheduling a hearing' });
      }

      const unfinishedCases = await Case.findAll({
        where: {
          assigned_judge_id: newCase.assigned_judge_id,
          case_id: { [Op.ne]: newCase.case_id },
          status: { [Op.ne]: 'Closed' },
        },
        transaction,
      });

      if (unfinishedCases.length > 0) {
        if (transaction) await transaction.rollback();
        return res.status(400).json({ message: 'The assigned judge is not available because they have unfinished cases.' });
      }

      const overlappingHearing = await Hearing.findOne({
        where: {
          hearing_date,
          hearing_time,
          status: 'Scheduled',
        },
        transaction,
      });

      if (overlappingHearing) {
        if (transaction) await transaction.rollback();
        return res.status(400).json({ message: 'A hearing is already scheduled at this date and time. Parallel scheduling is not allowed.' });
      }

      hearing = await Hearing.create({
        case_id: newCase.case_id,
        hearing_date,
        hearing_time,
        notes: hearing_notes || null,
        status: 'Scheduled',
      }, { transaction });
    }

    await transaction.commit();

    res.status(201).json({
      message: hearing ? 'Case registered successfully and hearing scheduled' : 'Case registered successfully',
      case_id: newCase.case_id,
      case_number: newCase.case_number,
      hearing_id: hearing?.hearing_id || null,
      hearing_scheduled: !!hearing,
    });
  } catch (error) {
    if (transaction) await transaction.rollback();
    console.error('Register case error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get all cases (with filters)
exports.getAllCases = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, search } = req.query;
    const offset = (page - 1) * limit;

    const whereClause = {};
    if (status) whereClause.status = status;
    if (search) {
      whereClause[Op.or] = [
        { case_number: { [Op.iLike]: `%${search}%` } },
        { plaintiff_name: { [Op.iLike]: `%${search}%` } },
        { defendant_name: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const { count, rows } = await Case.findAndCountAll({
      where: whereClause,
      include: [
        { model: User, as: 'judge', attributes: ['user_id', 'full_name', 'username'] },
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['filing_date', 'DESC']],
    });

    res.json({
      cases: rows,
      total: count,
      page: parseInt(page),
      totalPages: Math.ceil(count / limit),
      hasMore: page * limit < count,
    });
  } catch (error) {
    console.error('Get all cases error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get recent cases
exports.getRecentCases = async (req, res) => {
  try {
    const cases = await Case.findAll({
      limit: 10,
      order: [['filing_date', 'DESC']],
    });
    res.json(cases);
  } catch (error) {
    console.error('Recent cases error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get active cases (for scheduling dropdown)
exports.getActiveCases = async (req, res) => {
  try {
    const cases = await Case.findAll({
      where: { status: { [Op.ne]: 'Closed' } },
      attributes: ['case_id', 'case_number', 'case_type'],
      order: [['case_number', 'ASC']],
    });
    res.json(cases);
  } catch (error) {
    console.error('Active cases error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get single case by ID
exports.getCaseById = async (req, res) => {
  try {
    const { id } = req.params;
    const caseData = await Case.findByPk(id, {
      include: [
        { model: User, as: 'judge', attributes: ['user_id', 'full_name', 'username'] },
        { model: User, as: 'lawyer', attributes: ['user_id', 'full_name', 'username'] },
        { model: Hearing, attributes: ['hearing_id', 'hearing_date', 'hearing_time', 'status', 'notes'] },
        { model: Document, attributes: ['document_id', 'file_name', 'file_type', 'upload_date', 'file_path', 'evidence_type', 'evidence_date', 'description'] },
        { model: Complaint, attributes: ['complaint_id', 'complaint_text', 'date', 'status', 'user_id'] },
      ],
    });

    if (!caseData) {
      return res.status(404).json({ message: 'Case not found' });
    }

    res.json(caseData);
  } catch (error) {
    console.error('Get case by ID error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Track case by case number (public)
exports.trackCase = async (req, res) => {
  try {
    const { caseNumber } = req.params;
    const caseData = await Case.findOne({
      where: { case_number: caseNumber },
      include: [
        { model: User, as: 'judge', attributes: ['full_name'] },
      ],
      attributes: ['case_id', 'case_number', 'case_type', 'status', 'filing_date'],
    });

    if (!caseData) {
      return res.status(404).json({ message: 'Case not found' });
    }

    const nextHearing = await Hearing.findOne({
      where: { case_id: caseData.case_id, status: 'Scheduled' },
      order: [['hearing_date', 'ASC']],
    });

    res.json({
      ...caseData.toJSON(),
      judge_name: caseData.judge?.full_name || 'Not assigned',
      next_hearing: nextHearing ? `${nextHearing.hearing_date} ${nextHearing.hearing_time}` : null,
    });
  } catch (error) {
    console.error('Track case error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Assign judge to case
exports.assignJudge = async (req, res) => {
  try {
    const { id } = req.params;
    const { judgeId } = req.body;

    const caseData = await Case.findByPk(id);
    if (!caseData) {
      return res.status(404).json({ message: 'Case not found' });
    }

    caseData.assigned_judge_id = judgeId;
    await caseData.save();

    res.json({ message: 'Judge assigned successfully' });
  } catch (error) {
    console.error('Assign judge error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update case status
exports.updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const caseData = await Case.findByPk(id);
    if (!caseData) {
      return res.status(404).json({ message: 'Case not found' });
    }

    caseData.status = status;
    await caseData.save();

    res.json({ message: 'Status updated' });
  } catch (error) {
    console.error('Update status error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getCaseByNumber = async (req, res) => {
  try {
    const { caseNumber } = req.params;
    const caseData = await Case.findOne({
      where: { case_number: caseNumber },
      attributes: ['case_id', 'case_number', 'case_type', 'status', 'plaintiff_name', 'defendant_name', 'lawyer_id', 'judge_name', 'case_user_name'],
    });
    if (!caseData) return res.status(404).json({ message: 'Case not found' });
    res.json(caseData);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getMyCases = async (req, res) => {
  try {
    const { userId, username, full_name, role } = req.user;
    let whereClause = {};

    if (role.toLowerCase() === 'judge') {
      whereClause = {
        [Op.or]: [
          { assigned_judge_id: userId },
          { judge_name: username },
          ...(full_name ? [{ judge_name: full_name }] : [])
        ]
      };
    } else if (role.toLowerCase() === 'lawyer') {
      whereClause = {
        [Op.or]: [
          { lawyer_id: userId },
          { lawyer_name: username },
          ...(full_name ? [{ lawyer_name: full_name }] : [])
        ]
      };
    } else {
      // Public user: match by case_user_name (username or full_name) OR by plaintiff/defendant name
      whereClause = {
        [Op.or]: [
          { case_user_name: username },
          ...(full_name ? [
            { case_user_name: full_name },
            { plaintiff_name: full_name },
            { defendant_name: full_name }
          ] : [])
        ]
      };
    }

    const cases = await Case.findAll({
      where: whereClause,
      include: [
        { model: User, as: 'judge', attributes: ['user_id', 'full_name', 'username'] }
      ],
      order: [['filing_date', 'DESC']],
    });

    res.json(cases);
  } catch (error) {
    console.error('Get my cases error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
