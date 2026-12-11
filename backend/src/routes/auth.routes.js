import express from 'express';
import User from '../models/User.js';
import { protect, signToken } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { writeAutomationLog } from '../services/logService.js';

const router = express.Router();

function authPayload(user, token) {
  return { token, user: user.toSafeJSON() };
}

// First-run bootstrap: only allowed while the system has no users.
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { name, email, password, phone } = req.body;
    const count = await User.countDocuments();
    if (count > 0) {
      res.status(403);
      throw new Error('Registration is closed. Ask an admin to create your account.');
    }
    if (!name || !email || !password) {
      res.status(400);
      throw new Error('Name, email and password are required');
    }
    if (String(password).length < 6) {
      res.status(400);
      throw new Error('Password must be at least 6 characters');
    }
    const user = await User.create({ name, email, password, phone, role: 'admin' });
    await writeAutomationLog({
      operation: 'Setup',
      status: 'success',
      notes: `${user.name} created the administrator account`,
      user,
    });
    res.status(201).json(authPayload(user, signToken(user)));
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400);
      throw new Error('Email and password are required');
    }
    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      res.status(401);
      throw new Error('Invalid email or password');
    }
    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });
    res.json(authPayload(user, signToken(user)));
  })
);

router.get(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user.toSafeJSON() });
  })
);

router.get(
  '/users',
  protect,
  asyncHandler(async (req, res) => {
    const users = await User.find().sort({ createdAt: 1 });
    res.json(users.map((u) => u.toSafeJSON()));
  })
);

router.post(
  '/users',
  protect,
  asyncHandler(async (req, res) => {
    if (req.user.role !== 'admin') {
      res.status(403);
      throw new Error('Admin access required');
    }
    const { name, email, password, phone, role } = req.body;
    if (!name || !email || !password) {
      res.status(400);
      throw new Error('Name, email and password are required');
    }
    const exists = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (exists) {
      res.status(409);
      throw new Error('A user with that email already exists');
    }
    const user = await User.create({ name, email, password, phone, role: role === 'admin' ? 'admin' : 'manager' });
    await writeAutomationLog({
      operation: 'Setup',
      status: 'success',
      notes: `Created ${user.role} account for ${user.name}`,
      user: req.user,
    });
    res.status(201).json(user.toSafeJSON());
  })
);

export default router;
