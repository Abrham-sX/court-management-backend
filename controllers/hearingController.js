const { Hearing, Case } = require('../models');
const { Op } = require('sequelize');

// Schedule a new hearing
exports.scheduleHearing = async (req, res) => {
  try {
    const { case_id, hearing_date, hearing_time, notes } = req.body;

    if (!case_id || !hearing_date || !hearing_time) {
      return res.status(400).json({ message: 'Case, date, and time are required' });
    }

    // Check if case exists
    const caseExists = await Case.findByPk(case_id);
    if (!caseExists) {
      return res.status(404).json({ message: 'Case not found' });
    }

    // 1. A case must have a judge assigned to be scheduled
    if (!caseExists.assigned_judge_id) {
      return res.status(400).json({ message: 'No judge is assigned to this case. Please assign a judge before scheduling.' });
    }

    // 2. Only a judge will be available after finished cases
    // Check if the assigned judge has other active (unfinished) cases
    const unfinishedCases = await Case.findAll({
      where: {
        assigned_judge_id: caseExists.assigned_judge_id,
        case_id: { [Op.ne]: case_id },
        status: { [Op.ne]: 'Closed' }
      }
    });

    if (unfinishedCases.length > 0) {
      return res.status(400).json({
        message: 'The assigned judge is not available because they have unfinished cases.'
      });
    }

    // 3. There won't be cases with the same scheduling (no parallel schedule)
    const overlappingHearing = await Hearing.findOne({
      where: {
        hearing_date,
        hearing_time,
        status: 'Scheduled'
      }
    });

    if (overlappingHearing) {
      return res.status(400).json({
        message: 'A hearing is already scheduled at this date and time. Parallel scheduling is not allowed.'
      });
    }

    const hearing = await Hearing.create({
      case_id,
      hearing_date,
      hearing_time,
      notes,
      status: 'Scheduled',
    });

    res.status(201).json({
      message: 'Hearing scheduled successfully',
      hearing,
    });
  } catch (error) {
    console.error('Schedule hearing error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get hearings by case ID
exports.getHearingsByCase = async (req, res) => {
  try {
    const { caseId } = req.params;
    const hearings = await Hearing.findAll({
      where: { case_id: caseId },
      order: [['hearing_date', 'ASC']],
    });
    res.json(hearings);
  } catch (error) {
    console.error('Get hearings error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update hearing status
exports.updateHearingStatus = async (req, res) => {
  try {
    const { hearingId } = req.params;
    const { status } = req.body;

    const hearing = await Hearing.findByPk(hearingId);
    if (!hearing) {
      return res.status(404).json({ message: 'Hearing not found' });
    }

    hearing.status = status;
    await hearing.save();

    res.json({ message: 'Hearing status updated', hearing });
  } catch (error) {
    console.error('Update hearing error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get upcoming hearings (for dashboards)
exports.getUpcomingHearings = async (req, res) => {
  try {
    const hearings = await Hearing.findAll({
      where: {
        hearing_date: { [Op.gte]: new Date() },
        status: 'Scheduled',
      },
      include: [{ model: Case, attributes: ['case_number', 'case_type'] }],
      order: [['hearing_date', 'ASC']],
      limit: 10,
    });
    res.json(hearings);
  } catch (error) {
    console.error('Upcoming hearings error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Reschedule a hearing (update date/time)
exports.rescheduleHearing = async (req, res) => {
  try {
    const { hearingId } = req.params;
    const { hearing_date, hearing_time, notes } = req.body;

    if (!hearing_date || !hearing_time) {
      return res.status(400).json({ message: 'Date and time are required' });
    }

    const hearing = await Hearing.findByPk(hearingId);
    if (!hearing) {
      return res.status(404).json({ message: 'Hearing not found' });
    }

    // Check for conflicts at the new date/time (exclude this hearing)
    const conflict = await Hearing.findOne({
      where: {
        hearing_date,
        hearing_time,
        status: 'Scheduled',
        hearing_id: { [Op.ne]: hearingId },
      },
    });

    if (conflict) {
      return res.status(400).json({
        message: 'A hearing is already scheduled at this date and time.',
      });
    }

    hearing.hearing_date = hearing_date;
    hearing.hearing_time = hearing_time;
    if (notes !== undefined) hearing.notes = notes;
    hearing.status = 'Scheduled';
    await hearing.save();

    res.json({ message: 'Hearing rescheduled successfully', hearing });
  } catch (error) {
    console.error('Reschedule hearing error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};