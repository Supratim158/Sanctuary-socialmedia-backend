import { Router } from 'express';
import { getMessages, getChatRoom } from "../controllers/chatController.js";
import { verifyTokenAndAuthorization } from '../middleware/verifyToken.js';

const router = Router();

router.get("/messages", verifyTokenAndAuthorization, getMessages);
router.get("/chat-room", verifyTokenAndAuthorization, getChatRoom);

export default router;