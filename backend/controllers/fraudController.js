const AttendanceRecord = require('../models/AttendanceRecord');
const ScanAttempt = require('../models/ScanAttempt');
const { getSettings } = require('../utils/attendance');

exports.getFraudAlerts = async (req, res) => {
  try {
    const settings = await getSettings();
    const radius = settings?.geofence?.radiusMeters || 250;
    const flags = [];

    const records = await AttendanceRecord.find()
      .populate({ path: 'teacher', select: 'fullName teacherId' })
      .sort({ date: -1 })
      .limit(400);

    records.forEach((record) => {
      if (record.status === 'PENDING_REVIEW' || record.pendingReview) {
        flags.push({
          _id: `fraud-${record._id}`,
          type: 'UNVERIFIED_OFFLINE_ATTENDANCE',
          severity: 'HIGH',
          teacher: record.teacher,
          message: 'Offline attendance could not be verified and is pending review.',
          createdAt: record.createdAt,
          recordId: record._id
        });
        return;
      }

      if (record.verification?.accuracy && record.verification.accuracy > 100) {
        flags.push({
          _id: `fraud-acc-${record._id}`,
          type: 'LOW_GPS_ACCURACY',
          severity: 'MEDIUM',
          teacher: record.teacher,
          message: `GPS accuracy was ${record.verification.accuracy} m at check-in.`,
          createdAt: record.createdAt,
          recordId: record._id
        });
      }

      if (record.verification?.distanceMeters != null && radius) {
        const ratio = record.verification.distanceMeters / radius;
        if (ratio > 0.8) {
          flags.push({
            _id: `fraud-edge-${record._id}`,
            type: 'BORDERLINE_GEOFENCE',
            severity: 'LOW',
            teacher: record.teacher,
            message: `Check-in was ${record.verification.distanceMeters} m away (${Math.round(ratio * 100)}% of the allowed radius).`,
            createdAt: record.createdAt,
            recordId: record._id
          });
        }
      }
    });

    const failureRows = await ScanAttempt.aggregate([
      { $match: { teacher: { $ne: null } } },
      {
        $group: {
          _id: '$teacher',
          count: { $sum: 1 },
          lastAt: { $max: '$createdAt' },
          types: { $addToSet: '$type' }
        }
      },
      { $match: { count: { $gte: 3 } } },
      { $sort: { count: -1 } },
      { $limit: 25 },
      {
        $lookup: {
          from: 'teachers',
          localField: '_id',
          foreignField: '_id',
          as: 'teacher'
        }
      },
      { $unwind: '$teacher' }
    ]);

    failureRows.forEach((row) => {
      flags.push({
        _id: `fraud-fail-${row._id}`,
        type: 'REPEATED_FAILED_SCANS',
        severity: row.count >= 6 ? 'HIGH' : 'MEDIUM',
        teacher: {
          _id: row.teacher._id,
          fullName: row.teacher.fullName,
          teacherId: row.teacher.teacherId
        },
        message: `${row.count} failed attendance attempts (${row.types.join(', ')}).`,
        createdAt: row.lastAt
      });
    });

    flags.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({
      success: true,
      data: {
        flags,
        summary: {
          total: flags.length,
          high: flags.filter((flag) => flag.severity === 'HIGH').length,
          medium: flags.filter((flag) => flag.severity === 'MEDIUM').length,
          low: flags.filter((flag) => flag.severity === 'LOW').length
        }
      }
    });
  } catch (error) {
    console.error('Get fraud alerts error:', error);
    res.status(500).json({ success: false, message: 'Failed to analyze attendance activity' });
  }
};
