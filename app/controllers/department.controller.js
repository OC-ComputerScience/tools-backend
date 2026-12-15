import db from "../models/index.js";
import logger from "../config/logger.js";

const Department = db.Department;
const University = db.University;
const College = db.College;
const User = db.user;

const exports = {};

const includeRelations = [
  { model: University },
  { model: College },
  {
    model: User,
    as: "chairs",
    attributes: ["id", "fName", "lName", "email"],
    through: { attributes: [] },
  },
];

const assessmentWeightFrom = (value) => {
  if (value === "" || value == null) return null;
  const weight = Number(value);
  if (!Number.isInteger(weight) || weight < 0 || weight > 100) {
    return { error: "Assessment weight must be a whole number from 0 to 100" };
  }
  return weight;
};

const normalizeChairUserIds = (body) => {
  if (Array.isArray(body.chairUserIds)) {
    return [...new Set(body.chairUserIds.map(Number).filter((id) => Number.isFinite(id)))];
  }
  if (body.chairUserId != null && body.chairUserId !== "") {
    const id = Number(body.chairUserId);
    return Number.isFinite(id) ? [id] : [];
  }
  return [];
};

const departmentFields = (body) => {
  const assessmentWeight = assessmentWeightFrom(body.assessmentWeight);
  if (assessmentWeight?.error) {
    return { error: assessmentWeight.error };
  }
  return {
    fields: {
      universityId: body.universityId,
      collegeId: body.collegeId || null,
      code: body.code,
      name: body.name,
      assessmentWeight,
      chairUserId: null,
    },
    chairUserIds: normalizeChairUserIds(body),
  };
};

const syncChairs = async (department, chairUserIds) => {
  await department.setChairs(chairUserIds);
};

exports.create = async (req, res) => {
  try {
    const parsed = departmentFields(req.body);
    if (parsed.error) {
      return res.status(400).json({ message: parsed.error });
    }
    logger.debug(`Creating department with data: ${JSON.stringify(req.body)}`);
    const department = await Department.create(parsed.fields);
    await syncChairs(department, parsed.chairUserIds);
    const created = await Department.findByPk(department.id, {
      include: includeRelations,
    });
    logger.info(`Department created successfully: ${department.id}`);
    res.status(201).json(created);
  } catch (error) {
    logger.error(`Error creating department: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.findAll = async (req, res) => {
  try {
    logger.debug("Fetching all departments");
    const departments = await Department.findAll({
      include: includeRelations,
      order: [["code", "ASC"], ["name", "ASC"]],
    });
    logger.info(`Retrieved ${departments.length} departments`);
    res.json(departments);
  } catch (error) {
    logger.error(`Error retrieving departments: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.findAllforUniversity = async (req, res) => {
  const universityId = req.params.universityId;
  try {
    logger.debug(`Fetching departments for university: ${universityId}`);
    const departments = await Department.findAll({
      where: { universityId },
      include: includeRelations,
      order: [["code", "ASC"], ["name", "ASC"]],
    });
    logger.info(`Retrieved ${departments.length} departments for university: ${universityId}`);
    res.json(departments);
  } catch (error) {
    logger.error(`Error retrieving departments for university ${universityId}: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.findOne = async (req, res) => {
  const id = req.params.id;
  try {
    logger.debug(`Finding department with id: ${id}`);
    const department = await Department.findByPk(id, {
      include: includeRelations,
    });
    if (!department) {
      logger.warn(`Department not found with id: ${id}`);
      return res.status(404).json({ message: "Department not found" });
    }
    logger.info(`Department found: ${id}`);
    res.json(department);
  } catch (error) {
    logger.error(`Error retrieving department ${id}: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.update = async (req, res) => {
  const id = req.params.id;
  try {
    const parsed = departmentFields(req.body);
    if (parsed.error) {
      return res.status(400).json({ message: parsed.error });
    }
    logger.debug(`Updating department ${id} with data: ${JSON.stringify(req.body)}`);
    const department = await Department.findByPk(id);
    if (!department) {
      logger.warn(`Department not found with id: ${id}`);
      return res.status(404).json({ message: "Department not found" });
    }
    await department.update(parsed.fields);
    await syncChairs(department, parsed.chairUserIds);
    const updated = await Department.findByPk(id, {
      include: includeRelations,
    });
    logger.info(`Department ${id} updated successfully`);
    res.json(updated);
  } catch (error) {
    logger.error(`Error updating department ${id}: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

exports.delete = async (req, res) => {
  const id = req.params.id;
  try {
    logger.debug(`Attempting to delete department: ${id}`);
    const department = await Department.findByPk(id);
    if (!department) {
      logger.warn(`Department not found with id: ${id}`);
      return res.status(404).json({ message: "Department not found" });
    }
    await department.destroy();
    logger.info(`Department ${id} deleted successfully`);
    res.json({ message: "Department deleted successfully" });
  } catch (error) {
    logger.error(`Error deleting department ${id}: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

export default exports;
