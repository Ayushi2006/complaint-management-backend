const express = require('express');
const authController = require('../controllers/authController');
const { requireAuth } = require('../utils/auth');

const router = express.Router();
router.post('/signup', authController.signUp);
router.post('/login', authController.logIn);
router.post('/logout', authController.logOut);
router.get('/me', requireAuth, authController.currentUser);

module.exports = router;
