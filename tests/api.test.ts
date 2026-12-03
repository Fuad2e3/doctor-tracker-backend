import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app';
import { Doctor } from '../src/models/Doctor';
import { Patient } from '../src/models/Patient';
import { User } from '../src/models/User';

let mongoServer: MongoMemoryServer;
let authToken = '';

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    Patient.deleteMany({}),
    Doctor.deleteMany({}),
    User.deleteMany({}),
  ]);

  const registerRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Test Admin',
    email: 'testadmin@doctortracker.io',
    password: 'Password123!',
  });

  authToken = registerRes.body.data.token;
});

describe('Doctor Tracker Backend API', () => {
  it('enforces authentication and supports register, login, and /me', async () => {
    const unauthRes = await request(app).get('/api/v1/doctors');
    expect(unauthRes.status).toBe(401);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${authToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('testadmin@doctortracker.io');

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'testadmin@doctortracker.io',
      password: 'WrongPassword',
    });
    expect(badLogin.status).toBe(401);

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'testadmin@doctortracker.io',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.token).toBeTruthy();
  });

  it('creates, searches, filters, paginates, updates, and deletes doctors', async () => {
    const doc1 = await request(app)
      .post('/api/v1/doctors')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Dr. Sarah Jenkins',
        specialization: 'Cardiology',
        hospital: 'Metro General Hospital',
        phone: '+1 555 111 2222',
        email: 'sarah@metro.org',
      });
    expect(doc1.status).toBe(201);

    const duplicateRes = await request(app)
      .post('/api/v1/doctors')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Dr. Sarah Duplicate',
        specialization: 'Cardiology',
        hospital: 'Metro General Hospital',
        phone: '+1 555 111 3333',
        email: 'sarah@metro.org',
      });
    expect(duplicateRes.status).toBe(409);

    const doc2 = await request(app)
      .post('/api/v1/doctors')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Dr. Tariq Rahman',
        specialization: 'Neurology',
        hospital: 'City Medical Center',
        phone: '+1 555 444 5555',
        email: 'tariq@citymed.org',
      });
    expect(doc2.status).toBe(201);

    const searchRes = await request(app)
      .get('/api/v1/doctors?search=Sarah&specialization=Cardiology&page=1&limit=5')
      .set('Authorization', `Bearer ${authToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.items).toHaveLength(1);
    expect(searchRes.body.data.items[0].name).toBe('Dr. Sarah Jenkins');
    expect(searchRes.body.data.pagination.total).toBe(1);

    const patchRes = await request(app)
      .patch(`/api/v1/doctors/${doc2.body.data._id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ hospital: 'Central Care Hospital' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.hospital).toBe('Central Care Hospital');

    const delRes = await request(app)
      .delete(`/api/v1/doctors/${doc2.body.data._id}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deletedDoctorId).toBe(doc2.body.data._id);
  });

  it('manages doctor-specific patients and dedicated patient CRUD + filtering + analytics', async () => {
    const docRes = await request(app)
      .post('/api/v1/doctors')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Dr. Priya Patel',
        specialization: 'Pediatrics',
        hospital: 'Sunrise Clinic',
        phone: '+1 555 777 8888',
        email: 'priya@sunrise.org',
      });
    const doctorId = docRes.body.data._id;

    // Add patient under specific doctor
    const pat1Res = await request(app)
      .post(`/api/v1/doctors/${doctorId}/patients`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Eleanor Vance',
        age: 64,
        gender: 'Female',
        phone: '+1 555 999 0001',
        condition: 'Critical',
        diagnosis: 'Acute Respiratory Distress',
        visitDate: new Date().toISOString(),
      });
    expect(pat1Res.status).toBe(201);
    const patient1Id = pat1Res.body.data._id;

    // Add second patient via /patients
    const pat2Res = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Robert Miller',
        age: 58,
        gender: 'Male',
        phone: '+1 555 999 0002',
        condition: 'Stable',
        diagnosis: 'Routine Checkup',
        doctorId,
        visitDate: new Date().toISOString(),
      });
    expect(pat2Res.status).toBe(201);

    // Doctor's patient list
    const docPatientsRes = await request(app)
      .get(`/api/v1/doctors/${doctorId}/patients`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(docPatientsRes.status).toBe(200);
    expect(docPatientsRes.body.data.items).toHaveLength(2);

    // Filter patients by condition
    const criticalRes = await request(app)
      .get('/api/v1/patients?condition=Critical')
      .set('Authorization', `Bearer ${authToken}`);
    expect(criticalRes.status).toBe(200);
    expect(criticalRes.body.data.items).toHaveLength(1);
    expect(criticalRes.body.data.items[0].name).toBe('Eleanor Vance');

    // Edit patient
    const editPatRes = await request(app)
      .patch(`/api/v1/patients/${patient1Id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ condition: 'Recovering' });
    expect(editPatRes.status).toBe(200);
    expect(editPatRes.body.data.condition).toBe('Recovering');

    // Dashboard analytics aggregation
    const analyticsRes = await request(app)
      .get('/api/v1/dashboard/analytics?range=30d')
      .set('Authorization', `Bearer ${authToken}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.summary.totalDoctors).toBe(1);
    expect(analyticsRes.body.data.summary.totalPatients).toBe(2);
    expect(analyticsRes.body.data.patientsPerDoctor[0].patientCount).toBe(2);
    expect(analyticsRes.body.data.dateBasedStats).toHaveLength(30);

    // Delete patient from doctor's patient list
    const removeRes = await request(app)
      .delete(`/api/v1/doctors/${doctorId}/patients/${patient1Id}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(removeRes.status).toBe(200);

    const afterDeleteRes = await request(app)
      .get(`/api/v1/doctors/${doctorId}/patients`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(afterDeleteRes.body.data.items).toHaveLength(1);
  });
});
