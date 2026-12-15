import db from "../models/index.js";
import logger from "../config/logger.js";

const Assignment = db.Assignment;
const Department = db.Department;
const University = db.University;
const Course = db.course;
const Major = db.major;
const MajorOutcome = db.MajorOutcome;
const UniversityOutcome = db.UniversityOutcome;
const Section = db.section;
const Semester = db.Semester;
const AssignmentGrade = db.AssignmentGrade;

const normalizeKey = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const canvasFetchAll = async (path) => {
  const canvasDomain = (process.env.CANVAS_DOMAIN || "https://oklahomachristian.beta.instructure.com")
    .trim()
    .replace(/\/+$/, "");
  const apiToken = (process.env.CANVAS_API_TOKEN || "").trim();
  if (!apiToken) {
    const error = new Error("Canvas API token not configured");
    error.statusCode = 500;
    throw error;
  }

  let url = `${canvasDomain}/api/v1/${path}${path.includes("?") ? "&" : "?"}per_page=100`;
  const rows = [];

  while (url) {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
        "User-Agent": "OC-Tools",
      },
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      const error = new Error(`Canvas API ${response.status} ${response.statusText}`);
      error.statusCode = response.status;
      throw error;
    }

    const data = await response.json();
    if (Array.isArray(data)) rows.push(...data);

    const linkHeader = response.headers.get("Link");
    url = null;
    if (linkHeader) {
      const nextLink = linkHeader.split(",").find((link) => link.includes('rel="next"'));
      const match = nextLink && nextLink.match(/<(.*?)>/);
      if (match) url = match[1];
    }
  }

  return rows;
};

const exports = {};

const includeRelations = [
  {
    model: Department,
    include: [{ model: University }],
  },
  { model: Course, as: "course" },
  {
    model: MajorOutcome,
    as: "majorOutcomes",
    include: [{ model: Major }],
    through: { attributes: [] },
  },
  { model: UniversityOutcome },
];

const normalizeMajorOutcomeIds = (body) => {
  if (Array.isArray(body.majorOutcomeIds)) {
    return [...new Set(body.majorOutcomeIds.map(Number).filter((id) => Number.isFinite(id)))];
  }
  if (body.majorOutcomeId != null && body.majorOutcomeId !== "") {
    const id = Number(body.majorOutcomeId);
    return Number.isFinite(id) ? [id] : [];
  }
  return [];
};

const assignmentFields = (body) => {
  const coreAssessment = Boolean(body.coreAssessment);
  const majorOutcomeIds = coreAssessment ? [] : normalizeMajorOutcomeIds(body);
  const universityOutcomeId =
    coreAssessment || majorOutcomeIds.length === 0
      ? body.universityOutcomeId || null
      : null;
  return {
    fields: {
      departmentId: body.departmentId,
      courseId: body.courseId,
      name: body.name,
      totalPoints: body.totalPoints,
      description: String(body.description || "").trim(),
      coreAssessment,
      majorOutcomeId: null,
      universityOutcomeId,
    },
    majorOutcomeIds,
  };
};

const syncMajorOutcomes = async (assignment, majorOutcomeIds) => {
  await assignment.setMajorOutcomes(majorOutcomeIds);
};

exports.create = async (req, res) => {
  try {
    logger.debug(`Creating assignment with data: ${JSON.stringify(req.body)}`);
    const { fields, majorOutcomeIds } = assignmentFields(req.body);
    const assignment = await Assignment.create(fields);
    await syncMajorOutcomes(assignment, majorOutcomeIds);
    const created = await Assignment.findByPk(assignment.id, {
      include: includeRelations,
    });
    logger.info(`Assignment created successfully: ${assignment.id}`);
    res.status(201).json(created);
  } catch (error) {
    logger.error(`Error creating assignment: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.findAll = async (req, res) => {
  try {
    logger.debug("Fetching all assignments");
    const assignments = await Assignment.findAll({
      include: includeRelations,
      order: [["name", "ASC"]],
    });
    logger.info(`Retrieved ${assignments.length} assignments`);
    res.json(assignments);
  } catch (error) {
    logger.error(`Error retrieving assignments: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.findAllforDepartment = async (req, res) => {
  const departmentId = req.params.departmentId;
  try {
    logger.debug(`Fetching assignments for department: ${departmentId}`);
    const assignments = await Assignment.findAll({
      where: { departmentId },
      include: includeRelations,
      order: [["name", "ASC"]],
    });
    logger.info(`Retrieved ${assignments.length} assignments for department: ${departmentId}`);
    res.json(assignments);
  } catch (error) {
    logger.error(`Error retrieving assignments for department ${departmentId}: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.findOne = async (req, res) => {
  const id = req.params.id;
  try {
    logger.debug(`Finding assignment with id: ${id}`);
    const assignment = await Assignment.findByPk(id, {
      include: includeRelations,
    });
    if (!assignment) {
      logger.warn(`Assignment not found with id: ${id}`);
      return res.status(404).json({ message: "Assignment not found" });
    }
    logger.info(`Assignment found: ${id}`);
    res.json(assignment);
  } catch (error) {
    logger.error(`Error retrieving assignment ${id}: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.update = async (req, res) => {
  const id = req.params.id;
  try {
    logger.debug(`Updating assignment ${id} with data: ${JSON.stringify(req.body)}`);
    const assignment = await Assignment.findByPk(id);
    if (!assignment) {
      logger.warn(`Assignment not found with id: ${id}`);
      return res.status(404).json({ message: "Assignment not found" });
    }
    const { fields, majorOutcomeIds } = assignmentFields(req.body);
    await assignment.update(fields);
    await syncMajorOutcomes(assignment, majorOutcomeIds);
    const updated = await Assignment.findByPk(id, {
      include: includeRelations,
    });
    logger.info(`Assignment ${id} updated successfully`);
    res.json(updated);
  } catch (error) {
    logger.error(`Error updating assignment ${id}: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.delete = async (req, res) => {
  const id = req.params.id;
  try {
    logger.debug(`Attempting to delete assignment: ${id}`);
    const assignment = await Assignment.findByPk(id);
    if (!assignment) {
      logger.warn(`Assignment not found with id: ${id}`);
      return res.status(404).json({ message: "Assignment not found" });
    }
    const deletedGrades = await AssignmentGrade.destroy({ where: { assignmentId: id } });
    await assignment.destroy();
    logger.info(
      `Assignment ${id} deleted successfully${deletedGrades ? ` (removed ${deletedGrades} grades)` : ""}`
    );
    res.json({
      message: "Assignment deleted successfully",
      deletedGrades,
    });
  } catch (error) {
    logger.error(`Error deleting assignment ${id}: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.testInSemester = async (req, res) => {
  const id = req.params.id;
  const semesterId = req.query.semesterId || req.body?.semesterId;
  try {
    if (!semesterId) {
      return res.status(400).json({ message: "semesterId is required" });
    }

    const assignment = await Assignment.findByPk(id, {
      include: [{ model: Course, as: "course", attributes: ["id", "number", "description"] }],
    });
    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found" });
    }

    const semester = await Semester.findByPk(semesterId);
    if (!semester) {
      return res.status(404).json({ message: "Semester not found" });
    }

    const courseNumber = normalizeKey(assignment.course?.number);
    if (!courseNumber) {
      return res.json({
        found: false,
        sectionCount: 0,
        studentCount: 0,
        message: "Not found",
      });
    }

    const sections = await Section.findAll({
      where: { semesterId: semester.id },
      attributes: ["id", "courseNumber", "courseSection", "canvasSISCourseID", "sectionCode"],
      order: [["courseNumber", "ASC"], ["courseSection", "ASC"]],
    });
    const matchingSections = sections.filter(
      (section) => normalizeKey(section.courseNumber) === courseNumber
    );

    if (!matchingSections.length) {
      return res.json({
        found: false,
        sectionCount: 0,
        studentCount: 0,
        message: "Not found",
      });
    }

    if (!process.env.CANVAS_API_TOKEN) {
      return res.status(500).json({ message: "Canvas API token not configured" });
    }

    const assignmentNameKey = normalizeKey(assignment.name);
    let sectionCount = 0;
    let studentCount = 0;

    for (const section of matchingSections) {
      const sisCourseIdValue = String(section.canvasSISCourseID || section.sectionCode || "").trim();
      if (!sisCourseIdValue) continue;

      const sisCourseId = encodeURIComponent(sisCourseIdValue);
      let canvasAssignments;
      try {
        canvasAssignments = await canvasFetchAll(`courses/sis_course_id:${sisCourseId}/assignments`);
      } catch (error) {
        logger.warn(
          `Assignment test Canvas assignments failed for ${section.courseNumber}-${section.courseSection}: ${error.message}`
        );
        continue;
      }

      const canvasAssignment = (canvasAssignments || []).find(
        (item) => normalizeKey(item.name) === assignmentNameKey
      );
      if (!canvasAssignment) continue;

      sectionCount += 1;

      try {
        const enrollments = await canvasFetchAll(
          `courses/sis_course_id:${sisCourseId}/enrollments?type[]=StudentEnrollment`
        );
        studentCount += Array.isArray(enrollments) ? enrollments.length : 0;
      } catch (error) {
        logger.warn(
          `Assignment test enrollments failed for ${section.courseNumber}-${section.courseSection}: ${error.message}`
        );
        try {
          const submissions = await canvasFetchAll(
            `courses/sis_course_id:${sisCourseId}/assignments/${canvasAssignment.id}/submissions`
          );
          studentCount += Array.isArray(submissions) ? submissions.length : 0;
        } catch (submissionError) {
          logger.warn(
            `Assignment test submissions failed for ${section.courseNumber}-${section.courseSection}: ${submissionError.message}`
          );
        }
      }
    }

    if (!sectionCount) {
      return res.json({
        found: false,
        sectionCount: 0,
        studentCount: 0,
        message: "Not found",
      });
    }

    res.json({
      found: true,
      sectionCount,
      studentCount,
      message: `Found in ${sectionCount} section${sectionCount === 1 ? "" : "s"} with ${studentCount} student${studentCount === 1 ? "" : "s"}.`,
    });
  } catch (error) {
    logger.error(`Error testing assignment ${id}: ${error.message}`);
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export default exports;
