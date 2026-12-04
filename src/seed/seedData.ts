import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { Doctor } from '../models/Doctor';
import { PATIENT_CONDITIONS, PATIENT_GENDERS, Patient } from '../models/Patient';
import { User } from '../models/User';

const SPECIALIZATIONS = [
  'Cardiology',
  'Neurology',
  'Pediatrics',
  'Orthopedics',
  'Dermatology',
  'Oncology',
  'Endocrinology',
  'Internal Medicine',
] as const;

const HOSPITALS = [
  'Metro General Hospital',
  'City Medical Center',
  'Sunrise Clinic',
  'Central Care Hospital',
  'Harborview Health Institute',
] as const;

const DOCTOR_NAMES = [
  'Dr. Sarah Jenkins',
  'Dr. Tariq Rahman',
  'Dr. Priya Patel',
  'Dr. Marcus Chen',
  'Dr. Elena Alvarez',
  'Dr. Nadia Ahmed',
  'Dr. David Kim',
  'Dr. Liam OConnor',
  'Dr. Hannah Brooks',
  'Dr. Omar Farooq',
  'Dr. Sophia Rossi',
  'Dr. Victor Mensah',
  'Dr. Claire Bennett',
  'Dr. Arjun Mehta',
  'Dr. Grace Park',
  'Dr. Lucas Weber',
  'Dr. Fatima Zahra',
  'Dr. Ethan Wright',
  'Dr. Maya Lin',
  'Dr. Noah Goldstein',
  'Dr. Aisha Siddiqui',
  'Dr. Benjamin Foster',
  'Dr. Chloe Dupont',
  'Dr. Daniel Morales',
];

const FIRST_NAMES = [
  'Eleanor',
  'Robert',
  'Sofia',
  'David',
  'Amira',
  'James',
  'Isabella',
  'Muhammad',
  'Olivia',
  'Lucas',
  'Zara',
  'Henry',
  'Maya',
  'Ethan',
  'Nadia',
  'Daniel',
  'Charlotte',
  'Samuel',
  'Layla',
  'Alexander',
  'Hana',
  'Benjamin',
  'Chloe',
  'Rafael',
];

const LAST_NAMES = [
  'Vance',
  'Miller',
  'Morales',
  'Kim',
  'Hassan',
  'Carter',
  'Nguyen',
  'Ali',
  'Brooks',
  'Patel',
  'Foster',
  'Silva',
  'Chowdhury',
  'Walker',
  'Bennett',
  'Hernandez',
  'Sato',
  'Kowalski',
  'Khan',
  'Rossi',
];

const DIAGNOSES_BY_SPEC: Record<string, string[]> = {
  Cardiology: ['Hypertension', 'Atrial Fibrillation', 'Coronary Artery Disease', 'Arrhythmia'],
  Neurology: ['Chronic Migraine', 'Peripheral Neuropathy', 'Epilepsy Follow-up', 'Post-Stroke Rehab'],
  Pediatrics: ['Acute Bronchitis', 'Seasonal Asthma', 'Pediatric Fever', 'Allergic Rhinitis'],
  Orthopedics: ['ACL Tear Recovery', 'Lumbar Disc Herniation', 'Osteoarthritis', 'Rotator Cuff Strain'],
  Dermatology: ['Atopic Dermatitis', 'Psoriasis Flare', 'Contact Eczema', 'Rosacea'],
  Oncology: ['Post-Chemotherapy Review', 'Lymphoma Monitoring', 'Targeted Therapy Follow-up', 'Remission Check'],
  Endocrinology: ['Type 2 Diabetes', 'Hypothyroidism', 'Metabolic Syndrome', 'PCOS Management'],
  'Internal Medicine': ['Iron Deficiency Anemia', 'Chronic Fatigue', 'GERD Management', 'Annual Physical'],
};

function daysAgo(days: number): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(10, 30, 0, 0);
  return d;
}

export async function seedDatabase(forceReset = false): Promise<{
  adminEmail: string | null;
  doctorsCount: number;
  patientsCount: number;
}> {
  if (forceReset) {
    await Promise.all([
      Patient.deleteMany({}),
      Doctor.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  let seededAdminEmail: string | null = null;
  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.length >= 8) {
    const existingAdmin = await User.findOne({ email: env.ADMIN_EMAIL });
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
      await User.create({
        name: env.ADMIN_NAME,
        email: env.ADMIN_EMAIL,
        passwordHash,
        role: 'admin',
      });
    }
    seededAdminEmail = env.ADMIN_EMAIL;
  } else {
    console.log(
      '[Seed] ADMIN_EMAIL / ADMIN_PASSWORD not set in .env; skipping admin user seed (you can register via /login).'
    );
  }

  let doctors: Array<{
    _id: unknown;
    name: string;
    specialization: string;
    hospital: string;
  }> = await Doctor.find({}, 'name specialization hospital').lean();

  if (doctors.length === 0) {
    const doctorDocs = DOCTOR_NAMES.map((name, idx) => {
      const slug = name
        .toLowerCase()
        .replace(/^dr\.\s+/, '')
        .replace(/[^a-z0-9]+/g, '.');
      return {
        name,
        specialization: SPECIALIZATIONS[idx % SPECIALIZATIONS.length],
        hospital: HOSPITALS[idx % HOSPITALS.length],
        phone: `+1 (555) ${String(200 + idx).padStart(3, '0')}-${String(1100 + idx * 37).slice(0, 4)}`,
        email: `${slug}@doctortracker.org`,
        createdAt: daysAgo((idx * 3) % 85),
        updatedAt: daysAgo((idx * 3) % 85),
      };
    });

    await Doctor.insertMany(doctorDocs);
    doctors = await Doctor.find({}, 'name specialization hospital').lean();
  }

  const existingPatientsCount = await Patient.countDocuments();
  if (existingPatientsCount === 0 && doctors.length > 0) {
    const patientDocs = [];

    for (let i = 0; i < 140; i += 1) {
      // Skew distribution slightly so Top Doctors look realistic in bar charts
      const doctorIndex =
        i < 45 ? i % 6 : i % doctors.length;
      const doctor = doctors[doctorIndex];
      const firstName = FIRST_NAMES[i % FIRST_NAMES.length];
      const lastName = LAST_NAMES[(i * 7 + 3) % LAST_NAMES.length];
      const conditionWeight = i % 10;
      const condition =
        conditionWeight <= 4
          ? PATIENT_CONDITIONS[0] // Stable (50%)
          : conditionWeight <= 6
            ? PATIENT_CONDITIONS[1] // Recovering (20%)
            : conditionWeight <= 8
              ? PATIENT_CONDITIONS[2] // Observation (20%)
              : PATIENT_CONDITIONS[3]; // Critical (10%)

      const diagnoses =
        DIAGNOSES_BY_SPEC[doctor.specialization] ?? ['General Consultation'];
      const diagnosis = diagnoses[i % diagnoses.length];
      const visitDaysAgo = i % 30;
      const visitDate = daysAgo(visitDaysAgo);

      patientDocs.push({
        name: `${firstName} ${lastName}`,
        age: 18 + ((i * 5) % 68),
        gender: PATIENT_GENDERS[i % 2 === 0 ? 1 : 0],
        phone: `+1 (555) ${String(400 + (i % 500)).padStart(3, '0')}-${String(2000 + i * 19).slice(0, 4)}`,
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}${i}@example.com`,
        condition,
        diagnosis,
        notes: `Routine clinical checkup with ${doctor.name} at ${doctor.hospital}.`,
        visitDate,
        doctorId: doctor._id,
        createdAt: visitDate,
        updatedAt: visitDate,
      });
    }

    await Patient.insertMany(patientDocs);
  }

  const [doctorsCount, patientsCount] = await Promise.all([
    Doctor.countDocuments(),
    Patient.countDocuments(),
  ]);

  return {
    adminEmail: seededAdminEmail,
    doctorsCount,
    patientsCount,
  };
}
