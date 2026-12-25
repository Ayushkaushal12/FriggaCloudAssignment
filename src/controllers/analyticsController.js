import Task from '../models/Task.js';
import { getRecommendedAssignments, getWorkloadData } from '../services/analyticsService.js';

const scopedDeveloperId = (req) => (req.user.role === 'developer' ? req.user._id : null);

export const getDashboard = async (req, res, next) => {
  try {
    const developerId = scopedDeveloperId(req);
    const taskFilter = developerId ? { assignedTo: developerId } : {};
    const [workload, taskSummary] = await Promise.all([
      getWorkloadData(developerId),
      Task.aggregate([
        { $match: taskFilter },
        {
          $group: {
            _id: null,
            totalTasks: { $sum: 1 },
            completedTasks: {
              $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
            },
            pendingTasks: {
              $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] },
            },
            inProgressTasks: {
              $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
            },
            cancelledTasks: {
              $sum: { $cond: [{ $eq: ['$status', 'Cancelled'] }, 1, 0] },
            },
          },
        },
      ]),
    ]);

    const taskStats = {
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      inProgressTasks: 0,
      cancelledTasks: 0,
      ...taskSummary[0],
    };
    delete taskStats._id;
    const totalCapacity = workload.reduce((sum, item) => sum + item.weeklyCapacity, 0);
    const assignedHours = workload.reduce((sum, item) => sum + item.assignedHours, 0);

    return res.status(200).json({
      summary: {
        developerCount: workload.length,
        ...taskStats,
        activeTasks: taskStats.pendingTasks + taskStats.inProgressTasks,
        weeklyCapacity: totalCapacity,
        assignedHours,
        utilizationPercent: totalCapacity
          ? Math.round((assignedHours / totalCapacity) * 100)
          : 0,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getWorkload = async (req, res, next) => {
  try {
    const workload = await getWorkloadData(scopedDeveloperId(req));
    return res.status(200).json({ count: workload.length, workload });
  } catch (error) {
    return next(error);
  }
};

export const getRecommendations = async (req, res, next) => {
  try {
    const recommendations = await getRecommendedAssignments();
    return res.status(200).json({ count: recommendations.length, recommendations });
  } catch (error) {
    return next(error);
  }
};
