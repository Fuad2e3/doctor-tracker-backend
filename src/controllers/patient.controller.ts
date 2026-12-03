import { Request, Response } from 'express';
import * as patientService from '../services/patient.service';
import { asyncHandler } from '../utils/asyncHandler';

export const listPatients = asyncHandler(async (req: Request, res: Response) => {
  const data = await patientService.listPatients(req.query);
  res.status(200).json({
    success: true,
    data,
  });
});

export const createPatient = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientService.createPatient(req.body);
  res.status(201).json({
    success: true,
    message: 'Patient created successfully.',
    data: patient,
  });
});

export const getPatientById = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientService.getPatientById(String(req.params.id));
  res.status(200).json({
    success: true,
    data: patient,
  });
});

export const updatePatient = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientService.updatePatient(String(req.params.id), req.body);
  res.status(200).json({
    success: true,
    message: 'Patient updated successfully.',
    data: patient,
  });
});

export const deletePatient = asyncHandler(async (req: Request, res: Response) => {
  const result = await patientService.deletePatient(String(req.params.id));
  res.status(200).json({
    success: true,
    message: 'Patient deleted successfully.',
    data: result,
  });
});
