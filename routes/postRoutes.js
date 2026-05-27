import { Router } from 'express';
import { verifyTokenAndAuthorization } from '../middleware/verifyToken.js';
import { createPost, getPosts } from '../controllers/postController.js';

const router = Router();

router.post('/', verifyTokenAndAuthorization, createPost);
router.get('/', getPosts);

export default router;