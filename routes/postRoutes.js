import { Router } from 'express';
import { verifyTokenAndAuthorization } from '../middleware/verifyToken.js';
import { createPost, getPosts, getUserPosts } from '../controllers/postController.js';

const router = Router();

router.post('/', verifyTokenAndAuthorization, createPost);
router.get('/', getPosts);
router.get('/user/:userId', verifyTokenAndAuthorization, getUserPosts);

export default router;