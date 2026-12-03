import { Doctor } from '../models/Doctor';
import { PATIENT_CONDITIONS, Patient } from '../models/Patient';

export type AnalyticsRange = '7d' | '30d' | '90d' | '1y' | 'all';

function getStartDateForRange(range: AnalyticsRange): Date | null {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  switch (range) {
    case '7d':
      start.setUTCDate(start.getUTCDate() - 6);
      return start;
    case '30d':
      start.setUTCDate(start.getUTCDate() - 29);
      return start;
    case '90d':
      start.setUTCDate(start.getUTCDate() - 89);
      return start;
    case '1y':
      start.setUTCDate(start.getUTCDate() - 364);
      return start;
    case 'all':
      return null;
  }
}

function buildDateBuckets(
  range: AnalyticsRange,
  patientCounts: Array<{ _id: string; count: number }>,
  doctorCounts: Array<{ _id: string; count: number }>
) {
  const patientMap = new Map(patientCounts.map((item) => [item._id, item.count]));
  const doctorMap = new Map(doctorCounts.map((item) => [item._id, item.count]));

  const daysToFill =
    range === '7d'
      ? 7
      : range === '30d'
        ? 30
        : range === '90d'
          ? 90
          : null;

  if (daysToFill) {
    const result: Array<{ date: string; label: string; patients: number; doctors: number }> = [];
    const today = new Date();
    const cursor = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
    );
    cursor.setUTCDate(cursor.getUTCDate() - (daysToFill - 1));

    for (let i = 0; i < daysToFill; i += 1) {
      const isoDate = cursor.toISOString().slice(0, 10);
      const label = cursor.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });

      result.push({
        date: isoDate,
        label,
        patients: patientMap.get(isoDate) ?? 0,
        doctors: doctorMap.get(isoDate) ?? 0,
      });

      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return result;
  }

  // For '1y' and 'all', combine monthly keys returned by aggregation
  const allKeys = Array.from(new Set([...patientMap.keys(), ...doctorMap.keys()])).sort();
  return allKeys.map((key) => {
    const [year, month] = key.split('-').map(Number);
    const labelDate = new Date(Date.UTC(year, (month || 1) - 1, 1));
    const label = labelDate.toLocaleDateString('en-US', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    });

    return {
      date: key,
      label,
      patients: patientMap.get(key) ?? 0,
      doctors: doctorMap.get(key) ?? 0,
    };
  });
}

export async function getDashboardAnalytics(range: AnalyticsRange = '30d') {
  const startDate = getStartDateForRange(range);
  const useMonthlyGrouping = range === '1y' || range === 'all';
  const dateFormat = useMonthlyGrouping ? '%Y-%m' : '%Y-%m-%d';

  const patientDateMatch = startDate ? { visitDate: { $gte: startDate } } : {};
  const doctorDateMatch = startDate ? { createdAt: { $gte: startDate } } : {};

  const [patientAgg, doctorAgg, recentPatients] = await Promise.all([
    Patient.aggregate([
      {
        $facet: {
          totals: [{ $count: 'count' }],
          inRangeCount: [
            ...(Object.keys(patientDateMatch).length ? [{ $match: patientDateMatch }] : []),
            { $count: 'count' },
          ],
          conditionCounts: [
            { $group: { _id: '$condition', count: { $sum: 1 } } },
          ],
          dateSeries: [
            ...(Object.keys(patientDateMatch).length ? [{ $match: patientDateMatch }] : []),
            {
              $group: {
                _id: {
                  $dateToString: { format: dateFormat, date: '$visitDate' },
                },
                count: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
          ],
        },
      },
    ]),
    Doctor.aggregate([
      {
        $facet: {
          totals: [{ $count: 'count' }],
          inRangeCount: [
            ...(Object.keys(doctorDateMatch).length ? [{ $match: doctorDateMatch }] : []),
            { $count: 'count' },
          ],
          doctorsWithPatients: [
            {
              $lookup: {
                from: Patient.collection.name,
                let: { docId: '$_id' },
                pipeline: [
                  { $match: { $expr: { $eq: ['$doctorId', '$$docId'] } } },
                  { $count: 'count' },
                ],
                as: 'patientStats',
              },
            },
            {
              $addFields: {
                patientCount: {
                  $ifNull: [{ $arrayElemAt: ['$patientStats.count', 0] }, 0],
                },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                specialization: 1,
                hospital: 1,
                patientCount: 1,
              },
            },
            { $sort: { patientCount: -1, name: 1 } },
          ],
          dateSeries: [
            ...(Object.keys(doctorDateMatch).length ? [{ $match: doctorDateMatch }] : []),
            {
              $group: {
                _id: {
                  $dateToString: { format: dateFormat, date: '$createdAt' },
                },
                count: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
          ],
        },
      },
    ]),
    Patient.find({})
      .select('name age gender condition diagnosis visitDate doctorId')
      .populate('doctorId', 'name specialization')
      .sort({ visitDate: -1, createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const pFacet = patientAgg[0] ?? {};
  const dFacet = doctorAgg[0] ?? {};

  const totalDoctors: number = dFacet.totals?.[0]?.count ?? 0;
  const totalPatients: number = pFacet.totals?.[0]?.count ?? 0;
  const newPatientsInRange: number = pFacet.inRangeCount?.[0]?.count ?? 0;
  const newDoctorsInRange: number = dFacet.inRangeCount?.[0]?.count ?? 0;
  const avgPatientsPerDoctor =
    totalDoctors > 0 ? Number((totalPatients / totalDoctors).toFixed(1)) : 0;

  const conditionMap = new Map<string, number>(
    (pFacet.conditionCounts ?? []).map((item: { _id: string; count: number }) => [
      item._id,
      item.count,
    ])
  );

  const conditionBreakdown = PATIENT_CONDITIONS.map((condition) => {
    const count = conditionMap.get(condition) ?? 0;
    const percentage =
      totalPatients > 0 ? Number(((count / totalPatients) * 100).toFixed(1)) : 0;
    return { condition, count, percentage };
  });

  const criticalPatients = conditionMap.get('Critical') ?? 0;

  const allDoctorsWithCounts: Array<{
    _id: { toString: () => string };
    name: string;
    specialization: string;
    hospital: string;
    patientCount: number;
  }> = dFacet.doctorsWithPatients ?? [];

  const patientsPerDoctor = allDoctorsWithCounts.slice(0, 10).map((doc) => ({
    doctorId: doc._id.toString(),
    name: doc.name,
    shortName: doc.name.replace(/^Dr\.\s+/i, '').split(' ').slice(-1)[0] || doc.name,
    specialization: doc.specialization,
    hospital: doc.hospital,
    patientCount: doc.patientCount,
  }));

  const specMap = new Map<string, { doctorCount: number; patientCount: number }>();
  for (const doc of allDoctorsWithCounts) {
    const current = specMap.get(doc.specialization) ?? {
      doctorCount: 0,
      patientCount: 0,
    };
    current.doctorCount += 1;
    current.patientCount += doc.patientCount;
    specMap.set(doc.specialization, current);
  }

  const specializationBreakdown = Array.from(specMap.entries())
    .map(([specialization, stats]) => ({
      specialization,
      ...stats,
    }))
    .sort((a, b) => b.patientCount - a.patientCount);

  const dateBasedStats = buildDateBuckets(
    range,
    pFacet.dateSeries ?? [],
    dFacet.dateSeries ?? []
  );

  return {
    range,
    summary: {
      totalDoctors,
      totalPatients,
      avgPatientsPerDoctor,
      criticalPatients,
      newPatientsInRange,
      newDoctorsInRange,
    },
    patientsPerDoctor,
    dateBasedStats,
    conditionBreakdown,
    specializationBreakdown,
    recentPatients,
  };
}
