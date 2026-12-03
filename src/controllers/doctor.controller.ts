import { Request, Response } from 'express';
import * as doctorService from '../services/doctor.service';
import { asyncHandler } from '../utils/asyncHandler';

export const getDoctorsMeta = asyncHandler(async (_req: Request, res: Response) => {
  const data = await doctorService.getDoctorsMeta();
  res.status(200).json({
    success: true,
    data,
  });
});

export const listDoctors = asyncHandler(async (req: Request, res: Response) => {
  const data = await doctorService.listDoctors(req.query);
  res.status(200).json({
    success: true,
    data,
  });
});

export const createDoctor = asyncHandler(async (req: Request, res: Response) => {
  const doctor = await doctorService.createDoctor(req.body);
  res.status(201).json({
    success: true,
    message: 'Doctor created successfully.',
    data: doctor,
  });
});

export const getDoctorById = asyncHandler(async (req: Request, res: Response) => {
  const doctor = await doctorService.getDoctorById(String(req.params.id));
  res.status(200).json({
    success: true,
    data: doctor,
  });
});

export const updateDoctor = asyncHandler(async (req: Request, res: Response) => {
  const doctor = await doctorService.updateDoctor(String(req.params.id), req.body);
  res.status(200).json({
    success: true,
    message: 'Doctor updated successfully.',
    data: doctor,
  });
});

export const deleteDoctor = asyncHandler(async (req: Request, res: Response) => {
  const result = await doctorService.deleteDoctor(String(req.params.id));
  res.status(200).json({
    success: true,
    message: 'Doctor and assigned patients deleted successfully.',
    data: result,
  });
});

export const listDoctorPatients = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await doctorService.listDoctorPatients(String(req.params.id), req.query);
    res.status(200).json({
      success: true,
      data,
    });
  }
);

export const addPatientToDoctor = asyncHandler(
  async (req: Request, res: Response) => {
    const patient = await doctorService.addPatientToDoctor(String(req.params.id), req.body);
    res.status(201).json({
      success: true,
      message: 'Patient added to doctor successfully.',
      data: patient,
    });
  }
);

export const deleteDoctorPatient = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await doctorService.deleteDoctorPatient(
      String(req.params.id),
      String(req.params.patientId)
    );
    res.status(200).json({
      success: true,
      message: 'Patient removed from doctor list.',
      data: result,
    });
  }
);
