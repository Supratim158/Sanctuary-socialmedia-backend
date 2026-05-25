import { Router } from 'express';
import userController from "../controllers/userController.js";
import { verifyTokenAndAuthorization, verifyAdmin } from '../middleware/verifyToken.js';

const router = Router();

router.get("/", verifyTokenAndAuthorization, userController.getUser);
router.get("/all/users", verifyTokenAndAuthorization, userController.getAllUsers);
router.get("/verify/:otp", verifyTokenAndAuthorization, userController.verifyAccount);
router.put("/", verifyTokenAndAuthorization, userController.updateProfile);
router.delete("/", verifyTokenAndAuthorization, userController.deleteUser);
router.put("/public-key", verifyTokenAndAuthorization, userController.updatePublicKey);
router.get("/public-key/:userId", verifyTokenAndAuthorization, userController.getPublicKey);

export default router;