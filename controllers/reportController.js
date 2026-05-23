const { Case } = require('../models');
const { Op } = require('sequelize');
const PDFDocument = require('pdfkit');

exports.generateReport = async (req, res) => {
  try {
    const { type, startDate, endDate, caseType, status } = req.query;

    // Build dynamic where clause
    const whereClause = {};
    if (startDate && endDate) {
      whereClause.filing_date = {
        [Op.between]: [new Date(startDate), new Date(endDate)],
      };
    } else if (startDate) {
      whereClause.filing_date = { [Op.gte]: new Date(startDate) };
    } else if (endDate) {
      whereClause.filing_date = { [Op.lte]: new Date(endDate) };
    }
    if (caseType) whereClause.case_type = caseType;
    if (status) whereClause.status = status;

    const cases = await Case.findAll({ 
      where: whereClause, 
      order: [['filing_date', 'ASC']],
      raw: true // Using raw for easier PDF generation
    });

    // Generate PDF
    const doc = new PDFDocument({ 
      margin: 50,
      size: 'A4',
      info: {
        Title: `Court Report - ${type}`,
        Author: 'CMS System',
      }
    });

    const filename = `report_${type}_${Date.now()}.pdf`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/pdf');
    doc.pipe(res);

    // --- Header ---
    doc.rect(0, 0, 612, 120).fill('#2c1e14'); // Dark header background
    doc.fillColor('#ffffff').fontSize(26).font('Helvetica-Bold').text('CENTRAL GONDAR COURT', 50, 45);
    doc.fontSize(12).font('Helvetica').text('Official Judicial Operations & Case Management Report', 50, 75);
    doc.moveDown(4);

    // --- Report Metadata ---
    doc.fillColor('#2c1e14').fontSize(18).font('Helvetica-Bold').text(`REPORT: ${type.toUpperCase().replace('-', ' ')}`, 50, 150);
    doc.fontSize(10).font('Helvetica').fillColor('#666666').text(`Document ID: REF-${Math.random().toString(36).substr(2, 9).toUpperCase()}`, 50, 175);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 50, 188);
    
    if (startDate || endDate) {
      doc.text(`Reporting Period: ${startDate || 'Beginning'} to ${endDate || 'Present'}`, 50, 201);
    }
    
    // --- Summary Statistics ---
    const totalCases = cases.length;
    const ongoing = cases.filter(c => c.status && c.status !== 'Closed').length;
    const closed = totalCases - ongoing;
    const clearanceRate = totalCases > 0 ? ((closed / totalCases) * 100).toFixed(1) : '0';

    doc.rect(50, 230, 512, 80).fill('#f8f9fa');
    doc.rect(50, 230, 512, 80).stroke('#dee2e6');
    
    doc.fillColor('#2c1e14').fontSize(10).font('Helvetica-Bold');
    doc.text('TOTAL RECORDS', 70, 250);
    doc.text('ONGOING', 200, 250);
    doc.text('CLOSED', 330, 250);
    doc.text('CLEARANCE RATE', 440, 250);
    
    doc.fontSize(20).text(totalCases.toString(), 70, 270);
    doc.text(ongoing.toString(), 200, 270);
    doc.text(closed.toString(), 330, 270);
    doc.text(`${clearanceRate}%`, 440, 270);

    // --- Table Header ---
    const tableTop = 350;
    doc.fillColor('#2c1e14').fontSize(10).font('Helvetica-Bold');
    doc.text('CASE NUMBER', 50, tableTop);
    doc.text('TYPE', 155, tableTop);
    doc.text('PLAINTIFF', 215, tableTop);
    doc.text('DEFENDANT', 315, tableTop);
    doc.text('STATUS', 415, tableTop);
    doc.text('DATE FILED', 485, tableTop);
    
    doc.moveTo(50, tableTop + 15).lineTo(562, tableTop + 15).stroke('#2c1e14');
    
    // --- Table Content ---
    let rowY = tableTop + 25;
    doc.font('Helvetica').fontSize(9);

    cases.forEach((c, index) => {
      // Page break check
      if (rowY > 750) {
        doc.addPage();
        rowY = 50;
        doc.fillColor('#2c1e14').fontSize(10).font('Helvetica-Bold');
        doc.text('CASE NUMBER', 50, rowY);
        doc.text('TYPE', 155, rowY);
        doc.text('PLAINTIFF', 215, rowY);
        doc.text('DEFENDANT', 315, rowY);
        doc.text('STATUS', 415, rowY);
        doc.text('DATE FILED', 485, rowY);
        doc.moveTo(50, rowY + 15).lineTo(562, rowY + 15).stroke('#2c1e14');
        rowY += 30;
        doc.font('Helvetica').fontSize(9);
      }

      // Zebra striping
      if (index % 2 === 0) {
        doc.fillColor('#f8f9fa').rect(50, rowY - 5, 512, 20).fill();
      }

      doc.fillColor('#2c1e14');
      doc.text(c.case_number || 'N/A', 50, rowY);
      doc.text(c.case_type || 'N/A', 155, rowY);
      doc.text((c.plaintiff_name || 'N/A').substring(0, 18), 215, rowY);
      doc.text((c.defendant_name || 'N/A').substring(0, 18), 315, rowY);
      doc.text(c.status || 'N/A', 415, rowY);
      doc.text(c.filing_date ? new Date(c.filing_date).toISOString().split('T')[0] : 'N/A', 485, rowY);
      
      rowY += 20;
    });

    // --- Signature Space ---
    if (rowY > 600) {
      doc.addPage();
      rowY = 50;
    } else {
      rowY += 40;
    }

    doc.moveTo(50, rowY).lineTo(562, rowY).stroke('#dee2e6');
    rowY += 30;

    doc.fillColor('#2c1e14').fontSize(11).font('Helvetica-Bold');
    doc.text('OFFICIAL CERTIFICATION & SIGNATURE', 50, rowY);
    rowY += 15;
    
    doc.fontSize(10).font('Helvetica').fillColor('#666666');
    doc.text('I hereby certify that the above is a true and accurate record of the judicial proceedings and case management data for the specified reporting period as recorded in the Central Gondar Court Management System.', 50, rowY, { width: 512, lineGap: 4 });
    rowY += 60;

    doc.moveTo(50, rowY).lineTo(250, rowY).stroke('#2c1e14');
    doc.moveTo(362, rowY).lineTo(562, rowY).stroke('#2c1e14');
    
    rowY += 10;
    doc.fillColor('#2c1e14').fontSize(10).font('Helvetica-Bold');
    doc.text('AUTHORIZED SIGNATURE', 50, rowY);
    doc.text('DATE / OFFICIAL COURT SEAL', 362, rowY);
    
    rowY += 15;
    doc.fontSize(9).font('Helvetica').fillColor('#666666');
    doc.text('Printed Name & Title', 50, rowY);

    // --- Footer ---
    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(i);
      doc.fillColor('#999999').fontSize(8).text(
        `Generated by CMS System | Page ${i + 1} of ${pages.count} | Official Court Record`,
        50,
        780,
        { align: 'center', width: 512 }
      );
    }

    doc.end();
  } catch (error) {
    console.error('Report generation error:', error);
    res.status(500).json({ message: 'Failed to generate report' });
  }
};

// Get available report types and filter options (for UI dropdowns)
exports.getReportOptions = async (req, res) => {
  try {
    const caseTypes = await Case.findAll({
      attributes: ['case_type'],
      group: ['case_type'],
      raw: true,
    });
    const statuses = await Case.findAll({
      attributes: ['status'],
      group: ['status'],
      raw: true,
    });

    res.json({
      reportTypes: [
        { id: 'all-cases', label: 'All Cases' },
        { id: 'civil', label: 'Civil Cases' },
        { id: 'criminal', label: 'Criminal Cases' },
      ],
      caseTypes: caseTypes.map(t => t.case_type),
      statuses: statuses.map(s => s.status),
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};