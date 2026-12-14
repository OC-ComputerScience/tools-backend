import db from "../models/index.js";
import logger from "../config/logger.js";

const University = db.University;
const College = db.College;
const Department = db.Department;
const Major = db.major;
const MajorOutcome = db.MajorOutcome;
const UniversityOutcome = db.UniversityOutcome;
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

const average = (scores) =>
  scores.length
    ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 100) / 100
    : null;

const weightedAverage = (rows) => {
  const included = rows.filter((row) => {
    const weight = Number(row.assessmentWeight);
    return row.averageScore != null && Number.isFinite(weight) && weight > 0;
  });
  const weightTotal = included.reduce((sum, row) => sum + Number(row.assessmentWeight), 0);
  if (!weightTotal) return null;
  const weighted = included.reduce(
    (sum, row) => sum + row.averageScore * Number(row.assessmentWeight),
    0
  ) / weightTotal;
  return Math.round(weighted * 100) / 100;
};

const includedGradeCount = (rows) =>
  rows.reduce((sum, row) => {
    const weight = Number(row.assessmentWeight);
    if (row.averageScore == null || !Number.isFinite(weight) || weight <= 0) return sum;
    return sum + row.gradeCount;
  }, 0);

const degreeLabel = (major) => {
  if (!major) return "";
  return `${major.description || ""}${major.type ? ` (${major.type})` : ""}`.trim();
};

const semesterIdsFromQuery = (value) =>
  String(value || "")
    .split(",")
    .map((id) => Number(id))
    .filter((id) => Number.isFinite(id));

exports.findForUniversitySemester = async (req, res) => {
  const universityId = req.query.universityId;
  const semesterIds = semesterIdsFromQuery(req.query.semesterId);
  if (!universityId || !semesterIds.length) {
    return res.status(400).json({ message: "universityId and semesterId are required" });
  }

  try {
    logger.debug(`University assessment for university ${universityId}, semesters ${semesterIds.join(",")}`);

    const university = await University.findByPk(universityId);
    if (!university) {
      return res.status(404).json({ message: "University not found" });
    }

    const outcomeRows = await UniversityOutcome.findAll({
      where: { universityId },
      attributes: ["id", "universityId", "number", "name"],
    });
    if (!outcomeRows.length) {
      return res.json([]);
    }
    const universityOutcomes = new Map(outcomeRows.map((outcome) => [outcome.id, outcome]));

    const colleges = await College.findAll({
      where: { universityId },
      attributes: ["id", "name", "assessmentWeight"],
      order: [["name", "ASC"]],
    });
    const collegeIds = colleges.map((college) => college.id);

    const departments = collegeIds.length
      ? await Department.findAll({
          where: { collegeId: { [Op.in]: collegeIds } },
          attributes: ["id", "collegeId", "name", "assessmentWeight"],
        })
      : [];
    const departmentIds = departments.map((department) => department.id);

    const majors = departmentIds.length
      ? await Major.findAll({
          where: { departmentId: { [Op.in]: departmentIds } },
          attributes: ["id", "departmentId", "description", "type"],
          order: [["description", "ASC"], ["type", "ASC"]],
        })
      : [];
    const majorIds = majors.map((major) => major.id);
    const majorById = new Map(majors.map((major) => [Number(major.id), major]));

    // Degree outcomes linked to university outcomes
    const majorOutcomes = majorIds.length
      ? await MajorOutcome.findAll({
          where: { majorId: { [Op.in]: majorIds } },
          include: [{
            model: UniversityOutcome,
            as: "universityOutcomes",
            attributes: ["id", "universityId", "number", "name"],
            through: { attributes: [] },
          }],
        })
      : [];

    const universityOutcomeIdsByMajorOutcome = new Map();
    for (const majorOutcome of majorOutcomes) {
      const linked = (majorOutcome.universityOutcomes || []).filter(
        (outcome) => Number(outcome.universityId) === Number(university.id)
      );
      universityOutcomeIdsByMajorOutcome.set(
        Number(majorOutcome.id),
        linked.map((outcome) => Number(outcome.id))
      );
    }

    const linkedMajorOutcomeIds = majorOutcomes
      .filter((outcome) => (universityOutcomeIdsByMajorOutcome.get(Number(outcome.id)) || []).length)
      .map((outcome) => outcome.id);

    // Assignments mapped to those degree outcomes (non-core)
    const assignments = linkedMajorOutcomeIds.length
      ? await Assignment.findAll({
          where: { coreAssessment: false },
          include: [
            { model: Course, as: "course", attributes: ["id", "number"] },
            {
              model: MajorOutcome,
              as: "majorOutcomes",
              attributes: ["id"],
              where: { id: { [Op.in]: linkedMajorOutcomeIds } },
              required: true,
              through: { attributes: [] },
            },
          ],
        })
      : [];
    const courseNumbers = new Set(
      assignments.map((assignment) => normalizeKey(assignment.course?.number)).filter(Boolean)
    );
    const sections = courseNumbers.size
      ? await Section.findAll({
          where: { semesterId: { [Op.in]: semesterIds } },
          attributes: ["id", "courseNumber"],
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
    const assignmentById = new Map(assignments.map((assignment) => [assignment.id, assignment]));
    const scoresByMajorOutcome = new Map(linkedMajorOutcomeIds.map((id) => [Number(id), []]));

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
        const bucket = scoresByMajorOutcome.get(Number(majorOutcomeId));
        if (!bucket) continue;
        bucket.push(assessmentScore);
      }
    }

    const results = [...universityOutcomes.values()].map((universityOutcome) => {
      const collegeScores = [];
      for (const college of colleges) {
        const collegeDepartments = departments.filter(
          (department) => Number(department.collegeId) === Number(college.id)
        );
        const departmentScores = [];
        const degreeScores = [];

        for (const department of collegeDepartments) {
          const departmentMajorOutcomes = majorOutcomes.filter((outcome) => {
            const major = majorById.get(Number(outcome.majorId));
            return (
              major &&
              Number(major.departmentId) === Number(department.id) &&
              (universityOutcomeIdsByMajorOutcome.get(Number(outcome.id)) || []).includes(
                Number(universityOutcome.id)
              )
            );
          });
          if (!departmentMajorOutcomes.length) continue;

          const departmentScoreList = departmentMajorOutcomes.flatMap(
            (outcome) => scoresByMajorOutcome.get(Number(outcome.id)) || []
          );
          departmentScores.push({
            assessmentWeight: department.assessmentWeight,
            averageScore: average(departmentScoreList),
            gradeCount: departmentScoreList.length,
          });

          const outcomesByMajor = new Map();
          for (const outcome of departmentMajorOutcomes) {
            const majorId = Number(outcome.majorId);
            if (!outcomesByMajor.has(majorId)) outcomesByMajor.set(majorId, []);
            outcomesByMajor.get(majorId).push(outcome);
          }
          for (const [majorId, outcomesForMajor] of outcomesByMajor.entries()) {
            const major = majorById.get(Number(majorId));
            if (!major) continue;
            const degreeScoreList = outcomesForMajor.flatMap(
              (outcome) => scoresByMajorOutcome.get(Number(outcome.id)) || []
            );
            degreeScores.push({
              id: major.id,
              name: degreeLabel(major),
              departmentId: department.id,
              departmentName: department.name,
              averageScore: average(degreeScoreList),
              gradeCount: degreeScoreList.length,
            });
          }
        }

        if (!departmentScores.length) continue;
        collegeScores.push({
          id: college.id,
          name: college.name,
          assessmentWeight: college.assessmentWeight,
          averageScore: weightedAverage(departmentScores),
          gradeCount: includedGradeCount(departmentScores),
          degrees: degreeScores.sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""))),
        });
      }
      return {
        id: universityOutcome.id,
        number: universityOutcome.number,
        name: universityOutcome.name,
        averageScore: weightedAverage(collegeScores),
        gradeCount: includedGradeCount(collegeScores),
        colleges: collegeScores,
      };
    }).sort((a, b) => {
      const numberCompare = String(a.number || "").localeCompare(String(b.number || ""), undefined, {
        numeric: true,
        sensitivity: "base",
      });
      if (numberCompare) return numberCompare;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });

    for (const outcome of results) {
      outcome.scoreDescription = null;
      if (outcome.averageScore == null) continue;
      outcome.scoreDescription =
        assessmentScoreRowForAverage(Number(outcome.averageScore), scale)?.description || null;
    }

    logger.info(`University assessment returned ${results.length} university outcomes for university ${universityId}`);
    res.json(results);
  } catch (error) {
    logger.error(`Error calculating university assessment: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

export default exports;
