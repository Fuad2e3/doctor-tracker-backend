import { Doctor } from '../models/Doctor';
import { Patient, PatientCondition, PatientGender } from '../models/Patient';
import { AppError } from '../utils/AppError';
import { escapeRegex, parseDateRange, parsePagination } from '../utils/queryHelpers';

export interface ListPatientsParams {
  page?: number;
  limit?: number;
  search?: string;
  condition?: PatientCondition;
  gender?: PatientGender;
  doctorId?: string;
  fromDate?: string;
  toDate?: string;
  sortBy?: 'visitDate' | 'createdAt' | 'name' | 'age';
  sortOrder?: 'asc' | 'desc';
}

export interface CreatePatientInput {
  name: string;
  age: number;
  gender: PatientGender;
  phone: string;
  email?: string;
  condition: PatientCondition;
  diagnosis: string;
  notes?: string;
  visitDate?: Date;
  doctorId: string;
}

export async function listPatients(params: ListPatientsParams) {
  const { page, limit, skip } = parsePagination(params.page, params.limit);

  const filter: Record<string, unknown> = {};

  if (params.condition) {
    filter.condition = params.condition;
  }

  if (params.gender) {
    filter.gender = params.gender;
  }

  if (params.doctorId) {
    filter.doctorId = params.doctorId;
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

  const sortField = params.sortBy ?? 'visitDate';
  const sortDirection = params.sortOrder === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    Patient.find(filter)
      .select('-__v')
      .populate('doctorId', 'name specialization hospital')
      .sort({ [sortField]: sortDirection, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Patient.countDocuments(filter),
  ]);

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

export async function createPatient(input: CreatePatientInput) {
  const doctorExists = await Doctor.exists({ _id: input.doctorId });
  if (!doctorExists) {
    throw new AppError('Assigned doctor not found.', 404);
  }

  const created = await Patient.create(input);
  const populated = await Patient.findById(created._id)
    .select('-__v')
    .populate('doctorId', 'name specialization hospital')
    .lean();

  return populated;
}

export async function getPatientById(patientId: string) {
  const patient = await Patient.findById(patientId)
    .select('-__v')
    .populate('doctorId', 'name specialization hospital')
    .lean();

  if (!patient) {
    throw new AppError('Patient not found.', 404);
  }

  return patient;
}

export async function updatePatient(
  patientId: string,
  updates: Partial<CreatePatientInput>
) {
  if (updates.doctorId) {
    const doctorExists = await Doctor.exists({ _id: updates.doctorId });
    if (!doctorExists) {
      throw new AppError('Assigned doctor not found.', 404);
    }
  }

  const updated = await Patient.findByIdAndUpdate(
    patientId,
    { $set: updates },
    { new: true, runValidators: true }
  )
    .select('-__v')
    .populate('doctorId', 'name specialization hospital')
    .lean();

  if (!updated) {
    throw new AppError('Patient not found.', 404);
  }

  return updated;
}

export async function deletePatient(patientId: string) {
  const deleted = await Patient.findByIdAndDelete(patientId).lean();
  if (!deleted) {
    throw new AppError('Patient not found.', 404);
  }

  return {
    deletedPatientId: deleted._id.toString(),
  };
}
