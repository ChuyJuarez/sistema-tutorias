import { Router } from 'express';

import { authenticate } from '../../middlewares/authenticate';
import * as configuracionController from './configuracion.controller';

export const configuracionRouter = Router();

configuracionRouter.get('/topes-horas', authenticate, configuracionController.getTopes);
configuracionRouter.put('/topes-horas', authenticate, configuracionController.putTopes);
