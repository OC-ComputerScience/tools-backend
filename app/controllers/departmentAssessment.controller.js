import db from "../models/index.js";
import logger from "../config/logger.js";

const Major = db.major;
const MajorOutcome = db.MajorOutcome;
const Semester = db.Semester;
const Assignment = db.Assignment;
const Course = db.course;
const Section = db.section;
const AssignmentGrade = db.AssignmentGrade;
const AssessmentScore = db.AssessmentScore;
const Op = db.Sequelize.Op;

const exports = {};

const normalizeKey = (value) => String(value || "").trim().toLowerCase();

const assessmentScoreRowForGrade = (gradePercentage, scale) => {
  let match = null;
  for (const row of scale) {
    const percentage = Number(row.percentage);
    if (!Number.isFinite(percentage) || percentage > gradePercentage) continue;
    if (!match || percentage > Number(match.percentage)) match = row;
  }
  return match;
};

const assessmentScoreForGrade = (gradePercentage, scale) => {
  const match = assessmentScoreRowForGrade(gradePercentage, scale);
  return match ? Number(match.score) : null;
};

const assessmentScoreRowForAverage = (averageScore, scale) => {
  let match = null;
  for (const row of scale) {
    const score = Number(row.score);
    if (!Number.isFinite(score) || score > averageScore) continue;
    if (!match || score > Number(match.score)) match = row;
  }
  return match;
};

const semesterIdsFromQuery = (value) =>
  String(value || "")
    .split(",")
    .map((id) => Number(id))
    .filter((id) => Number.isFinite(id));

const degreeLabel = (major) => {
  if (!major) return "";
  return `${major.description || ""}${major.type ? ` (${major.type})` : ""}`.trim();
};

exports.findForDepartmentSemester = async (req, res) => {
  const departmentId = req.query.departmentId;
  const semesterIds = semesterIdsFromQuery(req.query.semesterId);
  if (!departmentId || !semesterIds.length) {
    return res.status(400).json({ message: "departmentId and semesterId are required" });
  }

  try {
    logger.debug(`Department assessment for department ${departmentId}, semesters ${semesterIds.join(",")}`);

    const majors = await Major.findAll({
      where: { departmentId },
      attributes: ["id", "description", "type"],
      order: [["description", "ASC"], ["type", "ASC"]],
    });
    const majorIds = majors.map((major) => major.id);
    const outcomes = majorIds.length
      ? await MajorOutcome.findAll({
          where: { majorId: { [Op.in]: majorIds } },
          include: [{ model: Major, attributes: ["id", "description", "type"] }],
          order: [["number", "ASC"], ["name", "ASC"]],
        })
      : [];
    const outcomeIds = outcomes.map((outcome) => outcome.id);
    if (!outcomeIds.length) {
      return res.json([]);
    }

    const assignments = await Assignment.findAll({
      where: { coreAssessment: false },
      include: [
        { model: Course, as: "course", attributes: ["id", "number"] },
        {
          model: MajorOutcome,
          as: "majorOutcomes",
          attributes: ["id"],
          where: { id: { [Op.in]: outcomeIds } },
          required: true,
          through: { attributes: [] },
        },
      ],
    });

    const courseNumbers = new Set(
      assignments.map((assignment) => normalizeKey(assignment.course?.number)).filter(Boolean)
    );
    const sections = courseNumbers.size
      ? await Section.findAll({
          where: { semesterId: { [Op.in]: semesterIds } },
          attributes: ["id", "courseNumber", "courseSection", "courseDescription", "semesterId"],
          include: [{ model: Semester, as: "semester", attributes: ["id", "name"] }],
          order: [["courseNumber", "ASC"], ["courseSection", "ASC"]],
        })
      : [];
    const matchingSections = sections.filter((section) =>
      courseNumbers.has(normalizeKey(section.courseNumber))
    );
    const sectionIds = matchingSections.map((section) => section.id);
    const sectionCourseById = new Map(
      matchingSections.map((section) => [section.id, normalizeKey(section.courseNumber)])
    );

    const assignmentIds = assignments.map((assignment) => assignment.id);
    const grades = sectionIds.length && assignmentIds.length
      ? await AssignmentGrade.findAll({
          where: {
            sectionId: { [Op.in]: sectionIds },
            assignmentId: { [Op.in]: assignmentIds },
          },
          attributes: ["assignmentId", "sectionId", "points"],
        })
      : [];

    const scale = await AssessmentScore.findAll();
    const percentageScale = scale.some((row) => Number(row.percentage) > 1);
    const formatScore = (score) => {
      const value = Number(score);
      if (!Number.isFinite(value)) return String(score);
      return Number.isInteger(value) ? String(value) : String(value);
    };
    const scoreColumns = [...new Set(
      scale.map((row) => Number(row.score)).filter((score) => Number.isFinite(score))
    )]
      .sort((a, b) => a - b)
      .map((score) => ({
        key: `score_${formatScore(score).replace(".", "_")}`,
        title: formatScore(score),
        score,
      }));
    const distributionFields = (sectionScores) => {
      const counts = Object.fromEntries(scoreColumns.map((column) => [column.key, 0]));
      for (const value of sectionScores) {
        const column = scoreColumns.find((item) => item.score === Number(value));
        if (column) counts[column.key] += 1;
      }
      return counts;
    };

    const assignmentById = new Map(assignments.map((assignment) => [assignment.id, assignment]));
    const scoresByOutcome = new Map(outcomeIds.map((id) => [Number(id), []]));
    const scoresByAssignmentSection = new Map();

    const average = (scores) =>
      scores.length
        ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 100) / 100
        : null;

    const assignmentOutcomeIds = (assignment) =>
      (assignment.majorOutcomes || []).map((outcome) => Number(outcome.id)).filter(Number.isFinite);

    for (const grade of grades) {
      const assignment = assignmentById.get(grade.assignmentId);
      const linkedOutcomeIds = assignment ? assignmentOutcomeIds(assignment) : [];
      if (!linkedOutcomeIds.length) continue;
      const assignmentCourse = normalizeKey(assignment.course?.number);
      if (!assignmentCourse || sectionCourseById.get(grade.sectionId) !== assignmentCourse) continue;

      const totalPoints = Number(assignment.totalPoints);
      const points = Number(grade.points);
      if (!Number.isFinite(totalPoints) || totalPoints <= 0 || !Number.isFinite(points)) continue;

      const ratio = points / totalPoints;
      const gradeValue = percentageScale ? ratio * 100 : ratio;
      const assessmentScore = assessmentScoreForGrade(gradeValue, scale);
      if (assessmentScore == null) continue;
      for (const majorOutcomeId of linkedOutcomeIds) {
        const bucket = scoresByOutcome.get(Number(majorOutcomeId));
        if (!bucket) continue;
        bucket.push(assessmentScore);
      }
      const scoreKey = `${assignment.id}|${grade.sectionId}`;
      if (!scoresByAssignmentSection.has(scoreKey)) scoresByAssignmentSection.set(scoreKey, []);
      scoresByAssignmentSection.get(scoreKey).push(assessmentScore);
    }

    const outcomeResults = outcomes.map((outcome) => {
      const scores = scoresByOutcome.get(Number(outcome.id)) || [];
      const outcomeAssignments = [];
      for (const assignment of assignments) {
        const linkedIds = assignmentOutcomeIds(assignment);
        if (!linkedIds.includes(Number(outcome.id))) continue;
        const assignmentCourse = normalizeKey(assignment.course?.number);
        const sectionsForAssignment = assignmentCourse
          ? matchingSections.filter((section) => sectionCourseById.get(section.id) === assignmentCourse)
          : [];
        if (!sectionsForAssignment.length) {
          outcomeAssignments.push({
            id: `${assignment.id}`,
            name: assignment.name,
            courseNumber: assignment.course?.number || "",
            courseSection: "",
            courseDescription: "",
            semesterName: "",
            averageScore: null,
            gradeCount: 0,
            ...distributionFields([]),
          });
          continue;
        }
        for (const section of sectionsForAssignment) {
          const sectionScores = scoresByAssignmentSection.get(`${assignment.id}|${section.id}`) || [];
          outcomeAssignments.push({
            id: `${assignment.id}-${section.id}`,
            name: assignment.name,
            courseNumber: section.courseNumber,
            courseSection: section.courseSection,
            courseDescription: section.courseDescription,
            semesterName: section.semester?.name || "",
            averageScore: average(sectionScores),
            gradeCount: sectionScores.length,
            ...distributionFields(sectionScores),
          });
        }
      }
      outcomeAssignments.sort((a, b) => {
        const sectionCompare = `${a.semesterName} ${a.courseNumber}-${a.courseSection}`.localeCompare(
          `${b.semesterName} ${b.courseNumber}-${b.courseSection}`
        );
        if (sectionCompare) return sectionCompare;
        return String(a.name || "").localeCompare(String(b.name || ""));
      });
      return {
        id: outcome.id,
        majorId: Number(outcome.majorId),
        number: outcome.number,
        name: outcome.name,
        averageScore: average(scores),
        gradeCount: scores.length,
        scoreColumns,
        ...distributionFields(scores),
        assignments: outcomeAssignments,
      };
    });

    const applyScoreDescription = (row) => {
      row.scoreDescription = null;
      if (row.averageScore == null) return;
      row.scoreDescription =
        assessmentScoreRowForAverage(Number(row.averageScore), scale)?.description || null;
    };

    for (const outcome of outcomeResults) {
      applyScoreDescription(outcome);
    }

    const outcomesByMajorId = new Map();
    for (const outcome of outcomeResults) {
      const majorId = Number(outcome.majorId);
      if (!outcomesByMajorId.has(majorId)) outcomesByMajorId.set(majorId, []);
      outcomesByMajorId.get(majorId).push(outcome);
    }

    const results = majors
      .map((major) => {
        const majorOutcomes = outcomesByMajorId.get(Number(major.id)) || [];
        if (!majorOutcomes.length) return null;
        const majorScores = majorOutcomes.flatMap(
          (outcome) => scoresByOutcome.get(Number(outcome.id)) || []
        );
        const degree = {
          id: major.id,
          description: major.description,
          type: major.type,
          name: degreeLabel(major),
          averageScore: average(majorScores),
          gradeCount: majorScores.length,
          scoreColumns,
          ...distributionFields(majorScores),
          outcomes: majorOutcomes,
        };
        applyScoreDescription(degree);
        return degree;
      })
      .filter(Boolean);

    logger.info(
      `Department assessment returned ${results.length} degrees (${outcomeResults.length} outcomes) for department ${departmentId}`
    );
    res.json(results);
  } catch (error) {
    logger.error(`Error calculating department assessment: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

export default exports;
