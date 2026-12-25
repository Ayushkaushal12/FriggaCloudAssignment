import mongoose from 'mongoose';
import Developer from '../models/Developer.js';
import Task from '../models/Task.js';

const TASK_FIELDS = new Set([
  'title',
  'description',
  'assignedTo',
  'requiredSkills',
  'estimatedHours',
  'priority',
  'status',
  'deadline',
]);
const PRIORITY_VALUES = ['Low', 'Medium', 'High', 'Critical'];
const STATUS_VALUES = ['Pending', 'In Progress', 'Completed', 'Cancelled'];
const POPULATE_ASSIGNEE = {
  path: 'assignedTo',
  select: 'name email role skills weeklyCapacity availability',
};

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const validateFields = (body) => {
  if (!isObject(body)) return 'Request body must be a JSON object';

  const unsupportedField = Object.keys(body).find((field) => !TASK_FIELDS.has(field));
  if (unsupportedField) return `Unsupported task field: ${unsupportedField}`;
  if (Object.hasOwn(body, 'title') && typeof body.title !== 'string') {
    return 'Task title must be a string';
  }
  if (Object.hasOwn(body, 'description') && typeof body.description !== 'string') {
    return 'Task description must be a string';
  }
  if (
    Object.hasOwn(body, 'estimatedHours') &&
    (typeof body.estimatedHours !== 'number' || !Number.isFinite(body.estimatedHours))
  ) {
    return 'Estimated hours must be a finite number';
  }
  if (
    Object.hasOwn(body, 'priority') &&
    !PRIORITY_VALUES.includes(body.priority)
  ) {
    return `Priority must be one of: ${PRIORITY_VALUES.join(', ')}`;
  }
  if (Object.hasOwn(body, 'status') && !STATUS_VALUES.includes(body.status)) {
    return `Status must be one of: ${STATUS_VALUES.join(', ')}`;
  }
  if (
    Object.hasOwn(body, 'requiredSkills') &&
    (!Array.isArray(body.requiredSkills) ||
      body.requiredSkills.some((skill) => typeof skill !== 'string'))
  ) {
    return 'Required skills must be an array of strings';
  }
  if (
    Object.hasOwn(body, 'deadline') &&
    (typeof body.deadline !== 'string' || Number.isNaN(Date.parse(body.deadline)))
  ) {
    return 'Deadline must be a valid date string';
  }
  if (
    Object.hasOwn(body, 'assignedTo') &&
    body.assignedTo !== null &&
    (typeof body.assignedTo !== 'string' || !isValidId(body.assignedTo))
  ) {
    return 'Assigned developer ID must be a valid ID or null';
  }

  return null;
};

const validateAssignee = async (assignedTo) => {
  if (assignedTo === undefined || assignedTo === null) return null;
  const developer = await Developer.findOne({ _id: assignedTo, role: 'developer' })
    .select('name email role');
  return developer ? null : 'Assigned developer was not found';
};

export const getTasks = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'developer') filter.assignedTo = req.user._id;

    if (req.query.status) {
      if (!STATUS_VALUES.includes(req.query.status)) {
        return res.status(400).json({ message: `Status must be one of: ${STATUS_VALUES.join(', ')}` });
      }
      filter.status = req.query.status;
    }
    if (req.query.priority) {
      if (!PRIORITY_VALUES.includes(req.query.priority)) {
        return res.status(400).json({
          message: `Priority must be one of: ${PRIORITY_VALUES.join(', ')}`,
        });
      }
      filter.priority = req.query.priority;
    }
    if (req.query.assignedTo && req.user.role !== 'developer') {
      if (!isValidId(req.query.assignedTo)) {
        return res.status(400).json({ message: 'A valid assigned developer ID is required' });
      }
      filter.assignedTo = req.query.assignedTo;
    }

    const tasks = await Task.find(filter)
      .populate(POPULATE_ASSIGNEE)
      .sort({ deadline: 1, createdAt: -1 });

    return res.status(200).json({ count: tasks.length, tasks });
  } catch (error) {
    return next(error);
  }
};

export const createTask = async (req, res, next) => {
  try {
    const validationError = validateFields(req.body);
    if (validationError) return res.status(400).json({ message: validationError });
    for (const field of ['title', 'estimatedHours', 'deadline']) {
      if (!Object.hasOwn(req.body, field)) {
        return res.status(400).json({ message: `${field} is required` });
      }
    }

    const assigneeError = await validateAssignee(req.body.assignedTo);
    if (assigneeError) return res.status(400).json({ message: assigneeError });

    const task = await Task.create(req.body);
    await task.populate(POPULATE_ASSIGNEE);
    return res.status(201).json({ task });
  } catch (error) {
    return next(error);
  }
};

export const updateTask = async (req, res, next) => {
  try {
    const validationError = validateFields(req.body);
    if (validationError) return res.status(400).json({ message: validationError });
    if (Object.keys(req.body).length === 0) {
      return res.status(400).json({ message: 'Provide at least one task field to update' });
    }

    if (Object.hasOwn(req.body, 'assignedTo')) {
      const assigneeError = await validateAssignee(req.body.assignedTo);
      if (assigneeError) return res.status(400).json({ message: assigneeError });
    }

    for (const [field, value] of Object.entries(req.body)) {
      req.task[field] = value;
    }
    await req.task.save();
    await req.task.populate(POPULATE_ASSIGNEE);

    return res.status(200).json({ task: req.task });
  } catch (error) {
    return next(error);
  }
};

export const deleteTask = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: 'A valid task ID is required' });
    }

    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    return res.status(200).json({ message: 'Task deleted successfully' });
  } catch (error) {
    return next(error);
  }
};
