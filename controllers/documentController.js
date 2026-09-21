const { Document, SystemLog } = require('../models');
const { upload } = require('../utils/helpers');
const fs = require('fs');
const path = require('path');

exports.uploadDocument = (req, res) => {
  upload.single('file')(req, res, async (err) => {
    try {
      if (err) {
        return res.status(400).json({ message: err.message });
      }

      const file = req.file;
      if (!file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }

      const { case_id, file_type, evidence_type, evidence_date, description } = req.body;
      if (!case_id) {
        return res.status(400).json({ message: 'Case is required' });
      }

      const document = await Document.create({
        case_id: parseInt(case_id, 10),
        file_name: file.originalname,
        file_path: `uploads/${file.filename}`,
        file_type: file_type || file.mimetype || 'Evidence',
        file_size: file.size,
        uploaded_by: req.user.userId,
        upload_date: new Date(),
        evidence_type: evidence_type || null,
        evidence_date: evidence_date || null,
        description: description || null,
      });

      await SystemLog.create({
        user_id: req.user.userId,
        action: `Uploaded document for case ${case_id}: ${file.originalname}`,
        details: description || '',
      });

      res.status(201).json({ message: 'Document uploaded', document });
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ message: 'Upload failed' });
    }
  });
};

exports.getDocumentsByCase = async (req, res) => {
  try {
    const documents = await Document.findAll({ where: { case_id: req.params.caseId } });
    res.json(documents);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.downloadDocument = async (req, res) => {
  try {
    const document = await Document.findByPk(req.params.documentId);
    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }

    let filePath = document.file_path;
    let resolvedPath;
    if (path.isAbsolute(filePath)) {
      resolvedPath = filePath;
    } else {
      if (filePath.startsWith('/uploads')) {
        filePath = filePath.substring(1);
      } else if (filePath.startsWith('uploads/')) {
        // normal case
      } else {
        // fallback
        filePath = `uploads/${filePath}`;
      }
      resolvedPath = path.resolve(process.cwd(), filePath);
    }

    if (!fs.existsSync(resolvedPath)) {
      console.error('File not found at:', resolvedPath);
      return res.status(404).json({ message: 'File not found on server' });
    }

    res.download(resolvedPath, document.file_name);
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ message: 'Download failed' });
  }
};
