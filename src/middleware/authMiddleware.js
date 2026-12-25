import mongoose from 'mongoose';
import User from '../models/User.js';
import Team from '../models/Team.js';
import Task from '../models/Task.js';
import { verifyAuthToken } from '../utils/jwt.js';

const sendUnauthorized = (res) =>
  res.status(401).json({ message: 'Authentication required. Provide a valid Bearer token.' });

export const authenticateToken = async (req, res, next) => {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return sendUnauthorized(res);

  let payload;
  try {
    payload = verifyAuthToken(match[1]);
  } catch (error) {
    if (error.statusCode === 500) return next(error);
    return sendUnauthorized(res);
  }

  if (typeof payload === 'string' || !mongoose.Types.ObjectId.isValid(payload.sub)) {
    return sendUnauthorized(res);
  }

  try {
    const user = await User.findById(payload.sub);
    if (!user) return sendUnauthorized(res);

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const authorizeRoles = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'You do not have permission to perform this action' });
  }

  return next();
};

export const requireTeamMembership = async (req, res, next) => {
  try {
    const teamId = req.params.teamId;
    if (!mongoose.Types.ObjectId.isValid(teamId)) {
      return res.status(400).json({ message: 'A valid team ID is required' });
    }

    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ message: 'Team not found' });

    const userId = req.user._id.toString();
    const belongsToTeam =
      team.manager.toString() === userId ||
      team.members.some((memberId) => memberId.toString() === userId);
    if (req.user.role !== 'admin' && !belongsToTeam) {
      return res.status(403).json({ message: 'You are not a member of this team' });
    }

    req.team = team;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const requireTaskAccess = async (req, res, next) => {
  try {
    const taskId = req.params.taskId || req.params.id;
    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({ message: 'A valid task ID is required' });
    }

    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    const userId = req.user._id.toString();
    if (req.user.role === 'admin') {
      req.task = task;
      return next();
    }

    if (req.user.role === 'developer') {
      if (!task.assignedTo || task.assignedTo.toString() !== userId) {
        return res.status(403).json({ message: 'You can only access tasks assigned to you' });
      }
      req.task = task;
      return next();
    }

    if (req.user.role === 'manager') {
      if (task.team) {
        const team = await Team.findById(task.team);
        if (!team || team.manager.toString() !== userId) {
          return res.status(403).json({ message: 'You can only access tasks in teams you manage' });
        }
        req.team = team;
      }
      req.task = task;
      return next();
    }

    return res.status(403).json({ message: 'You do not have permission to access this task' });
  } catch (error) {
    return next(error);
  }
};

export const allowDeveloperStatusUpdate = (req, res, next) => {
  if (
    req.user?.role !== 'developer' ||
    !req.task ||
    !req.task.assignedTo ||
    req.task.assignedTo.toString() !== req.user._id.toString()
  ) {
    return res.status(403).json({
      message: 'Developers can update the status of tasks assigned to them only',
    });
  }

  const fields = Object.keys(req.body || {});
  if (fields.length !== 1 || fields[0] !== 'status') {
    return res.status(400).json({ message: 'Developers can update only the task status' });
  }

  return next();
};

export const authorizeTaskUpdate = (req, res, next) => {
  if (req.user?.role === 'admin' || req.user?.role === 'manager') {
    return next();
  }

  return allowDeveloperStatusUpdate(req, res, next);
};
