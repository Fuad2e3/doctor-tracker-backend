import { Router } from 'express';
import * as doctorController from '../controllers/doctor.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  createDoctorSchema,
  doctorIdParamSchema,
  doctorPatientParamsSchema,
  listDoctorsQuerySchema,
  updateDoctorSchema,
} from '../validators/doctor.validator';
import {
  createDoctorPatientBodySchema,
  listPatientsQuerySchema,
} from '../validators/patient.validator';

const router = Router();

router.use(requireAuth);

router.get('/meta', doctorController.getDoctorsMeta);

router
  .route('/')
  .get(validate({ query: listDoctorsQuerySchema }), doctorController.listDoctors)
  .post(validate({ body: createDoctorSchema }), doctorController.createDoctor);

router
  .route('/:id')
  .get(validate({ params: doctorIdParamSchema }), doctorController.getDoctorById)
  .patch(
    validate({ params: doctorIdParamSchema, body: updateDoctorSchema }),
    doctorController.updateDoctor
  )
  .delete(validate({ params: doctorIdParamSchema }), doctorController.deleteDoctor);

router
  .route('/:id/patients')
  .get(
    validate({ params: doctorIdParamSchema, query: listPatientsQuerySchema }),
    doctorController.listDoctorPatients
  )
  .post(
    validate({ params: doctorIdParamSchema, body: createDoctorPatientBodySchema }),
    doctorController.addPatientToDoctor
  );

router.delete(
  '/:id/patients/:patientId',
  validate({ params: doctorPatientParamsSchema }),
  doctorController.deleteDoctorPatient
);

export default router;
