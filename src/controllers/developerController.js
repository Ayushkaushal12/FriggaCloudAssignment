import mongoose from 'mongoose';
import Developer from '../models/Developer.js';
import Task from '../models/Task.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_FIELDS = new Set([
  'name',
  'email',
  'role',
  'skills',
  'weeklyCapacity',
  'availability',
]);
const DEVELOPER_ROLES = ['admin', 'manager', 'developer'];
const AVAILABILITY_VALUES = ['available', 'busy', 'on_leave'];

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const validateFields = (body, { allowRole = false } = {}) => {
  if (!isObject(body)) return 'Request body must be a JSON object';

  const unsupportedField = Object.keys(body).find((field) => !ALLOWED_FIELDS.has(field));
  if (unsupportedField) return `Unsupported developer field: ${unsupportedField}`;
  if (Object.hasOwn(body, 'name') && typeof body.name !== 'string') {
    return 'Name must be a string';
  }
  if (Object.hasOwn(body, 'email')) {
    if (typeof body.email !== 'string' || !EMAIL_REGEX.test(body.email.trim())) {
      return 'Please provide a valid email address';
    }
  }
  if (Object.hasOwn(body, 'skills')) {
    if (!Array.isArray(body.skills) || body.skills.some((skill) => typeof skill !== 'string')) {
      return 'Skills must be an array of strings';
    }
  }
  if (
    Object.hasOwn(body, 'weeklyCapacity') &&
    (typeof body.weeklyCapacity !== 'number' || !Number.isFinite(body.weeklyCapacity))
  ) {
    return 'Weekly capacity must be a finite number';
  }
  if (
    Object.hasOwn(body, 'availability') &&
    !AVAILABILITY_VALUES.includes(body.availability)
  ) {
    return `Availability must be one of: ${AVAILABILITY_VALUES.join(', ')}`;
  }
  if (Object.hasOwn(body, 'role')) {
    if (!DEVELOPER_ROLES.includes(body.role)) {
      return `Role must be one of: ${DEVELOPER_ROLES.join(', ')}`;
    }
    if (!allowRole && body.role !== 'developer') {
      return 'Only admins can change developer roles';
    }
  }

  return null;
};

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const normalizeEmail = (email) => email.trim().toLowerCase();
const publicFields = 'name email role skills weeklyCapacity availability team createdAt updatedAt';

export const getDevelopers = async (req, res, next) => {
  try {
    const filter = { role: 'developer' };
    if (req.user.role === 'developer') filter._id = req.user._id;

    const developers = await Developer.find(filter)
      .select(publicFields)
      .sort({ name: 1 });

    return res.status(200).json({ count: developers.length, developers });
  } catch (error) {
    return next(error);
  }
};

export const createDeveloper = async (req, res, next) => {
  try {
    const validationError = validateFields(req.body);
    if (validationError) return res.status(400).json({ message: validationError });

    if (req.body.role && req.body.role !== 'developer') {
      return res.status(400).json({ message: 'This endpoint can create developer accounts only' });
    }
    if (!req.body.name || !req.body.email) {
      return res.status(400).json({ message: 'Name and email are required' });
    }

    const developer = await Developer.create({
      ...req.body,
      email: normalizeEmail(req.body.email),
      role: 'developer',
    });

    return res.status(201).json({ developer });
  } catch (error) {
    return next(error);
  }
};

export const updateDeveloper = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: 'A valid developer ID is required' });
    }

    if (Object.hasOwn(req.body || {}, 'role') && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admins can change developer roles' });
    }

    const validationError = validateFields(req.body, {
      allowRole: req.user.role === 'admin',
    });
    if (validationError) return res.status(400).json({ message: validationError });
    if (Object.keys(req.body).length === 0) {
      return res.status(400).json({ message: 'Provide at least one developer field to update' });
    }

    const developer = await Developer.findOne({ _id: req.params.id, role: 'developer' });
    if (!developer) return res.status(404).json({ message: 'Developer not found' });

    for (const [field, value] of Object.entries(req.body)) {
      developer[field] = field === 'email' ? normalizeEmail(value) : value;
    }
    await developer.save();

    return res.status(200).json({ developer });
  } catch (error) {
    return next(error);
  }
};

export const deleteDeveloper = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: 'A valid developer ID is required' });
    }

    const developer = await Developer.findOne({ _id: req.params.id, role: 'developer' });
    if (!developer) return res.status(404).json({ message: 'Developer not found' });

    if (await Task.exists({ assignedTo: developer._id })) {
      return res.status(409).json({
        message: "Reassign or remove the developer's tasks before deleting this developer",
      });
    }

    await Developer.deleteOne({ _id: developer._id });
    return res.status(200).json({ message: 'Developer deleted successfully' });
  } catch (error) {
    return next(error);
  }
};
