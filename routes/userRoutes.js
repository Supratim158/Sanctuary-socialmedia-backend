import { Router } from 'express';
import userController from "../controllers/userController.js";
import { verifyTokenAndAuthorization, verifyAdmin } from '../middleware/verifyToken.js';

const router = Router();

router.get("/check-username/:username", userController.checkUserName);

router.get("/", verifyTokenAndAuthorization, userController.getUser);

router.get("/all/users", verifyTokenAndAuthorization, userController.getAllUsers);

router.get("/verify/:otp", verifyTokenAndAuthorization, userController.verifyAccount);

router.put("/", verifyTokenAndAuthorization, userController.updateProfile);

router.delete("/", verifyTokenAndAuthorization, userController.deleteUser);

router.put("/public-key", verifyTokenAndAuthorization, userController.updatePublicKey);

router.get("/public-key/:userId", verifyTokenAndAuthorization, userController.getPublicKey);

router.put("/follow/:id", verifyTokenAndAuthorization, userController.followUser);

router.put("/unfollow/:id", verifyTokenAndAuthorization, userController.unfollowUser);

router.get("/followers/:id", verifyTokenAndAuthorization, userController.getFollowers);

router.get("/following/:id", verifyTokenAndAuthorization, userController.getFollowing);

router.get("/follow-status/:id", verifyTokenAndAuthorization, userController.checkFollowStatus);

export default router;