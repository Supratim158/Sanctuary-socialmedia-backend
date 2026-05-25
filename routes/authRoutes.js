import { Router } from 'express';
import authController from "../controllers/authController.js";
import { verifyTokenAndAuthorization } from '../middleware/verifyToken.js';

const router = Router();

router.post("/register", authController.createUser);
router.post("/login", authController.loginUser);
router.put("/change-password", verifyTokenAndAuthorization, authController.changePassword);

export default router;