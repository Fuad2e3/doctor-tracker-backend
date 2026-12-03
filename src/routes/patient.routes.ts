import { Router } from 'express';
import * as patientController from '../controllers/patient.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  createPatientBodySchema,
  listPatientsQuerySchema,
  patientIdParamSchema,
  updatePatientBodySchema,
} from '../validators/patient.validator';

const router = Router();

router.use(requireAuth);

router
  .route('/')
  .get(validate({ query: listPatientsQuerySchema }), patientController.listPatients)
  .post(validate({ body: createPatientBodySchema }), patientController.createPatient);

router
  .route('/:id')
  .get(validate({ params: patientIdParamSchema }), patientController.getPatientById)
  .patch(
    validate({ params: patientIdParamSchema, body: updatePatientBodySchema }),
    patientController.updatePatient
  )
  .delete(validate({ params: patientIdParamSchema }), patientController.deletePatient);

export default router;
