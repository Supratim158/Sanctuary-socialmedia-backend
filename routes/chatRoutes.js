const router = require('express').Router();
const chatController = require("../controllers/chatController");
const { verifyTokenAndAuthorization} = require('../middleware/verifyToken');

router.get("/messages",verifyTokenAndAuthorization, chatController.getMessages);

router.get("/chat-room",verifyTokenAndAuthorization, chatController.getChatRoom);

module.exports = router;