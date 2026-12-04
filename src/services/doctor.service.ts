import mongoose, { PipelineStage } from 'mongoose';
import { Doctor } from '../models/Doctor';
import { Patient, PatientCondition, PatientGender } from '../models/Patient';
import { AppError } from '../utils/AppError';
import { escapeRegex, parseDateRange, parsePagination } from '../utils/queryHelpers';

export interface ListDoctorsParams {
  page?: number;
  limit?: number;
  search?: string;
  specialization?: string;
  hospital?: string;
  fromDate?: string;
  toDate?: string;
  sortBy?: 'createdAt' | 'name' | 'patientCount';
  sortOrder?: 'asc' | 'desc';
}

export interface CreateDoctorInput {
  name: string;
  specialization: string;
  hospital: string;
  phone: string;
  email: string;
}

export interface ListDoctorPatientsParams {
  page?: number;
  limit?: number;
  search?: string;
  condition?: PatientCondition;
  gender?: PatientGender;
  fromDate?: string;
  toDate?: string;
}

export async function getDoctorsMeta() {
  const [specializations, hospitals, doctors] = await Promise.all([
    Doctor.distinct('specialization'),
    Doctor.distinct('hospital'),
    Doctor.find({}, 'name specialization hospital')
      .sort({ createdAt: -1, name: 1 })
      .lean(),
  ]);

  return {
    specializations: specializations.sort((a, b) => a.localeCompare(b)),
    hospitals: hospitals.sort((a, b) => a.localeCompare(b)),
    doctors,
  };
}

export async function listDoctors(params: ListDoctorsParams) {
  const { page, limit, skip } = parsePagination(params.page, params.limit);

  const match: Record<string, unknown> = {};

  if (params.specialization) {
    match.specialization = params.specialization;
  }

  if (params.hospital) {
    match.hospital = params.hospital;
  }

  const dateRange = parseDateRange(params.fromDate, params.toDate);
  if (dateRange) {
    match.createdAt = dateRange;
  }

  if (params.search) {
    const regex = new RegExp(escapeRegex(params.search), 'i');
    match.$or = [
      { name: regex },
      { specialization: regex },
      { hospital: regex },
      { email: regex },
      { phone: regex },
    ];
  }

  const sortField = params.sortBy ?? 'createdAt';
  const sortDirection = params.sortOrder === 'asc' ? 1 : -1;

  const pipeline: PipelineStage[] = [];

  if (Object.keys(match).length > 0) {
    pipeline.push({ $match: match });
  }

  // When sorting by createdAt/name, we can slice via $facet BEFORE $lookup to avoid joining unnecessary docs
  if (sortField !== 'patientCount') {
    pipeline.push({
      $sort: {
        [sortField]: sortDirection,
        _id: -1,
      },
    });
    pipeline.push({
      $facet: {
        items: [
          { $skip: skip },
          { $limit: limit },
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
              patientStats: 0,
              __v: 0,
            },
          },
        ],
        totalCount: [{ $count: 'count' }],
      },
    });
  } else {
    pipeline.push(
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
      { $project: { patientStats: 0, __v: 0 } },
      { $sort: { patientCount: sortDirection, createdAt: -1 } },
      {
        $facet: {
          items: [{ $skip: skip }, { $limit: limit }],
          totalCount: [{ $count: 'count' }],
        },
      }
    );
  }

  const [result] = await Doctor.aggregate(pipeline);
  const items = result?.items ?? [];
  const total = result?.totalCount?.[0]?.count ?? 0;

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function createDoctor(input: CreateDoctorInput) {
  const existing = await Doctor.findOne({ email: input.email }).lean();
  if (existing) {
    throw new AppError('A doctor with this email already exists.', 409);
  }

  const doctor = await Doctor.create(input);
  return {
    ...doctor.toObject(),
    patientCount: 0,
  };
}

export async function getDoctorById(doctorId: string) {
  const objectId = new mongoose.Types.ObjectId(doctorId);
  const [doctor, patientCount] = await Promise.all([
    Doctor.findById(objectId).select('-__v').lean(),
    Patient.countDocuments({ doctorId: objectId }),
  ]);

  if (!doctor) {
    throw new AppError('Doctor not found.', 404);
  }

  return {
    ...doctor,
    patientCount,
  };
}

export async function updateDoctor(
  doctorId: string,
  updates: Partial<CreateDoctorInput>
) {
  if (updates.email) {
    const existing = await Doctor.findOne({
      email: updates.email,
      _id: { $ne: doctorId },
    }).lean();
    if (existing) {
      throw new AppError('Another doctor already uses this email address.', 409);
    }
  }

  const updated = await Doctor.findByIdAndUpdate(
    doctorId,
    { $set: updates },
    { new: true, runValidators: true }
  )
    .select('-__v')
    .lean();

  if (!updated) {
    throw new AppError('Doctor not found.', 404);
  }

  const patientCount = await Patient.countDocuments({ doctorId: updated._id });
  return {
    ...updated,
    patientCount,
  };
}

export async function deleteDoctor(doctorId: string) {
  const doctor = await Doctor.findByIdAndDelete(doctorId).lean();
  if (!doctor) {
    throw new AppError('Doctor not found.', 404);
  }

  const deleteResult = await Patient.deleteMany({ doctorId: doctor._id });

  return {
    deletedDoctorId: doctor._id.toString(),
    deletedPatientsCount: deleteResult.deletedCount ?? 0,
  };
}

export async function listDoctorPatients(
  doctorId: string,
  params: ListDoctorPatientsParams
) {
  const doctor = await Doctor.findById(doctorId).select('-__v').lean();
  if (!doctor) {
    throw new AppError('Doctor not found.', 404);
  }

  const { page, limit, skip } = parsePagination(params.page, params.limit);
  const filter: Record<string, unknown> = {
    doctorId: doctor._id,
  };

  if (params.condition) {
    filter.condition = params.condition;
  }

  if (params.gender) {
    filter.gender = params.gender;
  }

  const dateRange = parseDateRange(params.fromDate, params.toDate);
  if (dateRange) {
    filter.visitDate = dateRange;
  }

  if (params.search) {
    const regex = new RegExp(escapeRegex(params.search), 'i');
    filter.$or = [
      { name: regex },
      { phone: regex },
      { email: regex },
      { diagnosis: regex },
    ];
  }

  const [items, total] = await Promise.all([
    Patient.find(filter)
      .select('-__v')
      .sort({ visitDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Patient.countDocuments(filter),
  ]);

  return {
    doctor,
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function addPatientToDoctor(
  doctorId: string,
  input: {
    name: string;
    age: number;
    gender: PatientGender;
    phone: string;
    email?: string;
    condition: PatientCondition;
    diagnosis: string;
    notes?: string;
    visitDate?: Date;
  }
) {
  const doctorExists = await Doctor.exists({ _id: doctorId });
  if (!doctorExists) {
    throw new AppError('Doctor not found.', 404);
  }

  const patient = await Patient.create({
    ...input,
    doctorId,
  });

  return patient.toObject();
}

export async function deleteDoctorPatient(doctorId: string, patientId: string) {
  const doctorExists = await Doctor.exists({ _id: doctorId });
  if (!doctorExists) {
    throw new AppError('Doctor not found.', 404);
  }

  const deleted = await Patient.findOneAndDelete({
    _id: patientId,
    doctorId,
  }).lean();

  if (!deleted) {
    throw new AppError('Patient not found under this doctor.', 404);
  }

  return {
    deletedPatientId: deleted._id.toString(),
    doctorId,
  };
}
