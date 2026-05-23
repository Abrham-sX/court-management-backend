const { Complaint, SystemLog } = require('../models');

exports.fileComplaint = async (req, res) => {
    try {
        const { case_id, complaint_text } = req.body;
        const complaint = await Complaint.create({
            case_id: case_id || null,
            user_id: req.user.user_id,
            complaint_text,
            date: new Date().toISOString().slice(0,10),
            status: 'pending'
        });
        await SystemLog.create({ user_id: req.user.user_id, action: `Filed complaint #${complaint.complaint_id}` });
        res.status(201).json(complaint);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.updateComplaintStatus = async (req, res) => {
    try {
        const { status } = req.body;
        const complaint = await Complaint.findByPk(req.params.id);
        if (!complaint) return res.status(404).json({ error: 'Complaint not found' });
        complaint.status = status;
        await complaint.save();
        await SystemLog.create({ user_id: req.user.user_id, action: `Updated complaint ${complaint.complaint_id} status to ${status}` });
        res.json(complaint);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};


exports.createComplaint = async (req, res) => {
  try {
    const { subject, description, case_id } = req.body;
    if (!subject || !description) {
      return res.status(400).json({ message: 'Subject and description required' });
    }

    const complaintText = `${subject}\n\n${description}`;
    const complaint = await Complaint.create({
      user_id: req.user.userId,
      case_id: case_id || null,
      complaint_text: complaintText,
      date: new Date().toISOString().slice(0, 10),
      status: 'pending',
    });

    await SystemLog.create({
      user_id: req.user.userId,
      action: `Filed complaint #${complaint.complaint_id}`,
      details: subject,
    });

    res.status(201).json({ message: 'Complaint filed', complaint });
  } catch (error) {
    console.error('Complaint error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
