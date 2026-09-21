const { Case, Hearing, Document } = require('../models');
const { Sequelize } = require('sequelize');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure uploads directory exists
const uploadDir = 'uploads/';
if (!fs.existsSync(uploadDir)){
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage }).single('file');

exports.assignCaseNumber = async (req, res) => {
  const { case_id, new_number } = req.body;
  try {
    const caseInstance = await Case.findByPk(case_id);
    if (!caseInstance) return res.status(404).json({ error: 'Case not found' });
    
    caseInstance.case_number = new_number;
    await caseInstance.save();
    
    res.json(caseInstance);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.uploadCaseFile = (req, res) => {
  upload(req, res, async (err) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'No file' });
    const { case_id, description, evidence_type, evidence_date } = req.body;
    try {
      const document = await Document.create({
        case_id: case_id,
        file_name: req.file.originalname,
        file_path: `uploads/${req.file.filename}`,
        file_type: req.file.mimetype,
        file_size: req.file.size,
        uploaded_by: req.user.userId,
        description: description || '',
        evidence_type: evidence_type || 'document',
        evidence_date: evidence_date || new Date(),
      });
      res.status(201).json(document);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
};

exports.getStats = async (req, res) => {
  try {
    const pendingRegistrations = await Case.count({ where: { status: 'Registered' } });
    
    const upcomingHearings = await Hearing.count({
      where: {
        status: 'Scheduled',
        hearing_date: { [Sequelize.Op.gte]: new Date() },
      },
    });

    const monthlyCases = await Case.count({
      where: {
        filing_date: {
          [Sequelize.Op.gte]: Sequelize.literal("DATE_TRUNC('month', NOW())"),
        },
      },
    });

    // Cases by status
    const casesByStatus = await Case.findAll({
      attributes: ['status', [Sequelize.fn('COUNT', Sequelize.col('status')), 'value']],
      group: ['status'],
      raw: true,
    });

    const statusData = casesByStatus.map(item => ({
      name: item.status,
      value: parseInt(item.value),
    }));

    // Monthly filings
    const monthlyFilings = await Case.findAll({
      attributes: [
        [Sequelize.fn('TO_CHAR', Sequelize.col('filing_date'), 'Mon'), 'month'],
        [Sequelize.fn('COUNT', Sequelize.col('case_id')), 'cases'],
      ],
      where: {
        filing_date: {
          [Sequelize.Op.gte]: Sequelize.literal("NOW() - INTERVAL '6 months'"),
        },
      },
      group: ['month', Sequelize.literal('EXTRACT(MONTH FROM filing_date)')],
      order: [[Sequelize.literal('EXTRACT(MONTH FROM filing_date)'), 'ASC']],
      raw: true,
    });

    res.json({
      pendingRegistrations,
      upcomingHearings,
      monthlyCases,
      casesByStatus: statusData,
      monthlyFilings,
    });
  } catch (error) {
    console.error('Clerk stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};