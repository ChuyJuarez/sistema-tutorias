import { Router } from 'express';

import { authenticate } from '../../middlewares/authenticate';
import { rateLimit } from '../../middlewares/rate-limit';
import * as authController from './auth.controller';

export const authRouter = Router();

const LOGIN_MAX = Number(process.env.LOGIN_RATE_LIMIT_MAX ?? 10);
const LOGIN_WINDOW = Number(process.env.LOGIN_RATE_LIMIT_WINDOW_SECONDS ?? 15 * 60);

const loginLimiter = rateLimit({
  keyPrefix: 'auth:login',
  max: LOGIN_MAX,
  windowSeconds: LOGIN_WINDOW,
});
const forgotLimiter = rateLimit({
  keyPrefix: 'auth:forgot',
  max: Number(process.env.FORGOT_RATE_LIMIT_MAX ?? 5),
  windowSeconds: Number(process.env.FORGOT_RATE_LIMIT_WINDOW_SECONDS ?? 15 * 60),
});
const resetLimiter = rateLimit({
  keyPrefix: 'auth:reset',
  max: Number(process.env.RESET_RATE_LIMIT_MAX ?? 5),
  windowSeconds: Number(process.env.RESET_RATE_LIMIT_WINDOW_SECONDS ?? 15 * 60),
});

authRouter.post('/login', loginLimiter, authController.login);
authRouter.post('/refresh', authController.refresh);
authRouter.post('/logout', authController.logout);
authRouter.post('/forgot-password', forgotLimiter, authController.forgotPassword);
authRouter.post('/reset-password', resetLimiter, authController.resetPassword);
authRouter.get('/me', authenticate, authController.me);
authRouter.patch('/password', authenticate, authController.changePassword);
