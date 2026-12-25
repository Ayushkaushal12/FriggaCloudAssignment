import mongoose from 'mongoose';
import User from '../models/User.js';
import { signAuthToken } from '../utils/jwt.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_BYTES = 72;
const PROFILE_FIELDS = new Set([
  'name',
  'email',
  'skills',
  'weeklyCapacity',
  'availability',
  'currentPassword',
  'newPassword',
]);

const normalizeEmail = (email) => email.trim().toLowerCase();

const isValidPassword = (password) =>
  typeof password === 'string' &&
  password.length >= PASSWORD_MIN_LENGTH &&
  Buffer.byteLength(password, 'utf8') <= PASSWORD_MAX_BYTES;

const publicUser = (user) => user.toJSON();

const respondWithAuth = (res, user, statusCode, token = signAuthToken(user._id)) => {
  res.status(statusCode).json({
    message: statusCode === 201 ? 'Registration successful' : 'Login successful',
    token,
    user: publicUser(user),
  });
};

const handleDuplicateEmail = (error, res) => {
  if (error?.code !== 11000 || error?.keyPattern?.email === undefined) return false;

  res.status(409).json({ message: 'An account with this email already exists' });
  return true;
};

export const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      return res.status(400).json({ message: 'Name must be between 2 and 80 characters' });
    }
    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ message: 'Please provide a valid email address' });
    }
    if (!isValidPassword(password)) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters and no more than 72 UTF-8 bytes',
      });
    }
    if (Object.hasOwn(req.body, 'role') || Object.hasOwn(req.body, 'team')) {
      return res.status(400).json({ message: 'Role and team cannot be set during registration' });
    }

    const normalizedEmail = normalizeEmail(email);
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const user = new User({ name: name.trim(), email: normalizedEmail, password });
    const token = signAuthToken(user._id);
    await user.save();
    return respondWithAuth(res, user, 201, token);
  } catch (error) {
    if (handleDuplicateEmail(error, res)) return;
    if (error instanceof mongoose.Error.ValidationError) {
      return res.status(400).json({ message: error.message });
    }
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ message: 'Please provide a valid email address' });
    }

    const user = await User.findOne({ email: normalizeEmail(email) }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    return respondWithAuth(res, user, 200);
  } catch (error) {
    return next(error);
  }
};

export const getMe = (req, res) => {
  res.status(200).json({ user: publicUser(req.user) });
};

export const updateProfile = async (req, res, next) => {
  try {
    const body = req.body || {};
    const unexpectedFields = Object.keys(body).filter((field) => !PROFILE_FIELDS.has(field));
    if (unexpectedFields.length) {
      return res.status(400).json({
        message: `Unsupported profile field: ${unexpectedFields[0]}`,
      });
    }
    if (Object.keys(body).length === 0) {
      return res.status(400).json({ message: 'Provide at least one profile field to update' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    for (const field of ['name', 'email', 'skills', 'weeklyCapacity', 'availability']) {
      if (Object.hasOwn(body, field)) {
        if (field === 'email') {
          if (typeof body.email !== 'string' || !EMAIL_REGEX.test(body.email.trim())) {
            return res.status(400).json({ message: 'Please provide a valid email address' });
          }
          user.email = normalizeEmail(body.email);
        } else {
          if (field === 'name' && typeof body.name !== 'string') {
            return res.status(400).json({ message: 'Name must be a string' });
          }
          if (
            field === 'skills' &&
            (!Array.isArray(body.skills) || body.skills.some((skill) => typeof skill !== 'string'))
          ) {
            return res.status(400).json({ message: 'Skills must be an array of strings' });
          }
          if (
            field === 'weeklyCapacity' &&
            (typeof body.weeklyCapacity !== 'number' || !Number.isFinite(body.weeklyCapacity))
          ) {
            return res.status(400).json({ message: 'Weekly capacity must be a number' });
          }
          if (
            field === 'availability' &&
            !['available', 'busy', 'on_leave'].includes(body.availability)
          ) {
            return res.status(400).json({
              message: 'Availability must be available, busy, or on_leave',
            });
          }
          user[field] = body[field];
        }
      }
    }

    const hasCurrentPassword = Object.hasOwn(body, 'currentPassword');
    const hasNewPassword = Object.hasOwn(body, 'newPassword');
    if (hasCurrentPassword !== hasNewPassword) {
      return res.status(400).json({ message: 'Current and new passwords must be provided together' });
    }
    if (hasNewPassword) {
      if (typeof body.currentPassword !== 'string' || !body.currentPassword) {
        return res.status(400).json({ message: 'Current password is required to change password' });
      }
      if (!isValidPassword(body.newPassword)) {
        return res.status(400).json({
          message: 'New password must be at least 8 characters and no more than 72 UTF-8 bytes',
        });
      }

      const passwordUser = await User.findById(req.user._id).select('+password');
      if (!passwordUser || !(await passwordUser.comparePassword(body.currentPassword))) {
        return res.status(401).json({ message: 'Current password is incorrect' });
      }
      user.password = body.newPassword;
    }

    await user.save();
    return res.status(200).json({
      message: 'Profile updated successfully',
      user: publicUser(user),
    });
  } catch (error) {
    if (handleDuplicateEmail(error, res)) return;
    if (error instanceof mongoose.Error.ValidationError) {
      return res.status(400).json({ message: error.message });
    }
    return next(error);
  }
};
