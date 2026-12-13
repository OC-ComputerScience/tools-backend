import db from "../models/index.js";
import logger from "../config/logger.js";

const MajorOutcome = db.MajorOutcome;
const Major = db.major;
const Department = db.Department;
const University = db.University;
const UniversityOutcome = db.UniversityOutcome;

const exports = {};

const includeRelations = [
  {
    model: Major,
    include: [
      {
        model: Department,
        include: [{ model: University }],
      },
    ],
  },
  {
    model: UniversityOutcome,
    as: "universityOutcomes",
    through: { attributes: [] },
    include: [{ model: University }],
  },
];

const universityOutcomeIdsFromBody = (body) => {
  const rawIds = Array.isArray(body.universityOutcomeIds)
    ? body.universityOutcomeIds
    : body.universityOutcomeId
      ? [body.universityOutcomeId]
      : [];
  return [...new Set(rawIds.filter((id) => id != null && id !== "").map((id) => Number(id)))];
};

const fieldsFromBody = (body) => {
  const {
    universityOutcomeIds,
    universityOutcomeId,
    universityOutcomes,
    major,
    ...fields
  } = body;
  return fields;
};

exports.create = async (req, res) => {
  try {
    logger.debug(`Creating major outcome with data: ${JSON.stringify(req.body)}`);
    const majorOutcome = await MajorOutcome.create(fieldsFromBody(req.body));
    await majorOutcome.setUniversityOutcomes(universityOutcomeIdsFromBody(req.body));
    const created = await MajorOutcome.findByPk(majorOutcome.id, {
      include: includeRelations,
    });
    logger.info(`Major outcome created successfully: ${majorOutcome.id}`);
    res.status(201).json(created);
  } catch (error) {
    logger.error(`Error creating major outcome: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.findAll = async (req, res) => {
  try {
    logger.debug("Fetching all major outcomes");
    const majorOutcomes = await MajorOutcome.findAll({
      include: includeRelations,
      order: [["number", "ASC"], ["name", "ASC"]],
    });
    logger.info(`Retrieved ${majorOutcomes.length} major outcomes`);
    res.json(majorOutcomes);
  } catch (error) {
    logger.error(`Error retrieving major outcomes: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.findAllforMajor = async (req, res) => {
  const majorId = req.params.majorId;
  try {
    logger.debug(`Fetching major outcomes for major: ${majorId}`);
    const majorOutcomes = await MajorOutcome.findAll({
      where: { majorId },
      include: includeRelations,
      order: [["number", "ASC"], ["name", "ASC"]],
    });
    logger.info(`Retrieved ${majorOutcomes.length} major outcomes for major: ${majorId}`);
    res.json(majorOutcomes);
  } catch (error) {
    logger.error(`Error retrieving major outcomes for major ${majorId}: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.findAllforDepartment = async (req, res) => {
  const departmentId = req.params.departmentId;
  try {
    logger.debug(`Fetching major outcomes for department: ${departmentId}`);
    const majors = await Major.findAll({
      where: { departmentId },
      attributes: ["id"],
    });
    const majorIds = majors.map((major) => major.id);
    const majorOutcomes = majorIds.length
      ? await MajorOutcome.findAll({
          where: { majorId: majorIds },
          include: includeRelations,
          order: [["number", "ASC"], ["name", "ASC"]],
        })
      : [];
    logger.info(`Retrieved ${majorOutcomes.length} major outcomes for department: ${departmentId}`);
    res.json(majorOutcomes);
  } catch (error) {
    logger.error(`Error retrieving major outcomes for department ${departmentId}: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.findOne = async (req, res) => {
  const id = req.params.id;
  try {
    logger.debug(`Finding major outcome with id: ${id}`);
    const majorOutcome = await MajorOutcome.findByPk(id, {
      include: includeRelations,
    });
    if (!majorOutcome) {
      logger.warn(`Major outcome not found with id: ${id}`);
      return res.status(404).json({ message: "Major Outcome not found" });
    }
    logger.info(`Major outcome found: ${id}`);
    res.json(majorOutcome);
  } catch (error) {
    logger.error(`Error retrieving major outcome ${id}: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.update = async (req, res) => {
  const id = req.params.id;
  try {
    logger.debug(`Updating major outcome ${id} with data: ${JSON.stringify(req.body)}`);
    const majorOutcome = await MajorOutcome.findByPk(id);
    if (!majorOutcome) {
      logger.warn(`Major outcome not found with id: ${id}`);
      return res.status(404).json({ message: "Major Outcome not found" });
    }
    await majorOutcome.update(fieldsFromBody(req.body));
    await majorOutcome.setUniversityOutcomes(universityOutcomeIdsFromBody(req.body));
    const updated = await MajorOutcome.findByPk(id, {
      include: includeRelations,
    });
    logger.info(`Major outcome ${id} updated successfully`);
    res.json(updated);
  } catch (error) {
    logger.error(`Error updating major outcome ${id}: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.delete = async (req, res) => {
  const id = req.params.id;
  try {
    logger.debug(`Attempting to delete major outcome: ${id}`);
    const majorOutcome = await MajorOutcome.findByPk(id);
    if (!majorOutcome) {
      logger.warn(`Major outcome not found with id: ${id}`);
      return res.status(404).json({ message: "Major Outcome not found" });
    }
    await majorOutcome.destroy();
    logger.info(`Major outcome ${id} deleted successfully`);
    res.json({ message: "Major Outcome deleted successfully" });
  } catch (error) {
    logger.error(`Error deleting major outcome ${id}: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

export default exports;
