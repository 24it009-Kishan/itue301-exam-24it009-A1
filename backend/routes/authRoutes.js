const express = require('express');
const { register, agentRegister, login } = require('../controllers/authController');

const router = express.Router();

router.post('/register', register);
router.post('/agent-register', agentRegister);
router.post('/login', login);

module.exports = router;
