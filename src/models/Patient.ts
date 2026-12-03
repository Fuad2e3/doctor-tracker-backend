import mongoose, { Document, Schema } from 'mongoose';

export const PATIENT_CONDITIONS = [
  'Stable',
  'Recovering',
  'Observation',
  'Critical',
] as const;

export const PATIENT_GENDERS = ['Male', 'Female', 'Other'] as const;

export type PatientCondition = (typeof PATIENT_CONDITIONS)[number];
export type PatientGender = (typeof PATIENT_GENDERS)[number];

export interface IPatient extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  age: number;
  gender: PatientGender;
  phone: string;
  email?: string;
  condition: PatientCondition;
  diagnosis: string;
  notes?: string;
  visitDate: Date;
  doctorId: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const patientSchema = new Schema<IPatient>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    age: {
      type: Number,
      required: true,
      min: 0,
      max: 130,
    },
    gender: {
      type: String,
      enum: PATIENT_GENDERS,
      required: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    condition: {
      type: String,
      enum: PATIENT_CONDITIONS,
      default: 'Stable',
      required: true,
    },
    diagnosis: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    visitDate: {
      type: Date,
      default: Date.now,
      required: true,
    },
    doctorId: {
      type: Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes optimized for doctor-scoped queries, condition/date filters, and search
patientSchema.index({ doctorId: 1, createdAt: -1 });
patientSchema.index({ condition: 1, createdAt: -1 });
patientSchema.index({ gender: 1, createdAt: -1 });
patientSchema.index({ visitDate: -1 });
patientSchema.index({ createdAt: -1 });
patientSchema.index({
  name: 'text',
  phone: 'text',
  email: 'text',
  diagnosis: 'text',
});

export const Patient =
  (mongoose.models.Patient as mongoose.Model<IPatient>) ||
  mongoose.model<IPatient>('Patient', patientSchema);
