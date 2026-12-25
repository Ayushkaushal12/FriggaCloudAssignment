import Developer from '../models/Developer.js';
import Task from '../models/Task.js';

const ACTIVE_STATUSES = ['Pending', 'In Progress'];
const DEVELOPER_FIELDS = 'name email role skills weeklyCapacity availability';

export const getWorkloadData = async (developerId = null) => {
  const developerFilter = { role: 'developer' };
  if (developerId) developerFilter._id = developerId;

  const developers = await Developer.find(developerFilter)
    .select(DEVELOPER_FIELDS)
    .sort({ name: 1 })
    .lean();
  if (developers.length === 0) return [];

  const summaries = await Task.aggregate([
    { $match: { assignedTo: { $in: developers.map((developer) => developer._id) } } },
    {
      $group: {
        _id: '$assignedTo',
        totalTasks: { $sum: 1 },
        activeTasks: {
          $sum: { $cond: [{ $in: ['$status', ACTIVE_STATUSES] }, 1, 0] },
        },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
        },
        assignedHours: {
          $sum: {
            $cond: [{ $in: ['$status', ACTIVE_STATUSES] }, '$estimatedHours', 0],
          },
        },
      },
    },
  ]);

  const summaryByDeveloper = new Map(
    summaries.map((summary) => [summary._id.toString(), summary])
  );

  return developers.map((developer) => {
    const summary = summaryByDeveloper.get(developer._id.toString()) || {};
    const assignedHours = summary.assignedHours || 0;
    const weeklyCapacity = developer.weeklyCapacity || 0;

    return {
      developer,
      totalTasks: summary.totalTasks || 0,
      activeTasks: summary.activeTasks || 0,
      completedTasks: summary.completedTasks || 0,
      assignedHours,
      weeklyCapacity,
      availableHours: Math.max(0, weeklyCapacity - assignedHours),
      utilizationPercent: weeklyCapacity
        ? Math.round((assignedHours / weeklyCapacity) * 100)
        : 0,
      overloaded: assignedHours > weeklyCapacity,
    };
  });
};

export const getRecommendedAssignments = async () => {
  const [workload, unassignedTasks] = await Promise.all([
    getWorkloadData(),
    Task.find({
      assignedTo: null,
      status: { $in: ACTIVE_STATUSES },
    }).sort({ priority: -1, deadline: 1, createdAt: 1 }),
  ]);

  const priority = { Critical: 4, High: 3, Medium: 2, Low: 1 };
  unassignedTasks.sort(
    (left, right) =>
      priority[right.priority] - priority[left.priority] ||
      left.deadline.getTime() - right.deadline.getTime()
  );
  const recommendations = [];

  for (const task of unassignedTasks) {
    const requiredSkills = task.requiredSkills.map((skill) => skill.toLowerCase());
    const candidates = workload
      .filter(
        (item) =>
          item.developer.availability === 'available' &&
          item.availableHours >= task.estimatedHours
      )
      .map((item) => {
        const matchingSkills = item.developer.skills.filter((skill) =>
          requiredSkills.includes(skill.toLowerCase())
        );
        const skillScore = requiredSkills.length
          ? matchingSkills.length / requiredSkills.length
          : 1;
        const capacityScore = item.weeklyCapacity
          ? item.availableHours / item.weeklyCapacity
          : 0;

        return {
          item,
          matchingSkills,
          score: skillScore * 100 + capacityScore,
        };
      })
      .sort((left, right) => right.score - left.score);

    const selected = candidates[0];
    if (!selected) {
      recommendations.push({
        task,
        recommendedDeveloper: null,
        reason: 'No available developer has enough remaining weekly capacity.',
      });
      continue;
    }

    selected.item.assignedHours += task.estimatedHours;
    selected.item.availableHours -= task.estimatedHours;
    selected.item.utilizationPercent = selected.item.weeklyCapacity
      ? Math.round((selected.item.assignedHours / selected.item.weeklyCapacity) * 100)
      : 0;

    recommendations.push({
      task,
      recommendedDeveloper: selected.item.developer,
      matchingSkills: selected.matchingSkills,
      remainingHoursAfterAssignment: selected.item.availableHours,
      score: Math.round(selected.score * 100) / 100,
      reason: requiredSkills.length
        ? `Matches ${selected.matchingSkills.length} of ${requiredSkills.length} required skills and has enough capacity.`
        : 'Has the most suitable available capacity.',
    });
  }

  return recommendations;
};
