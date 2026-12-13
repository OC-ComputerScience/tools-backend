import db from "../models/index.js";
import logger from "../config/logger.js";

const Major = db.major;
const Department = db.Department;
const exports = {};

const includeRelations = [
  { model: Department },
];

// Create and Save a new Major
exports.create = (req, res) => {
  if (!req.body.code || !req.body.description) {
    logger.warn("Major creation attempt with missing required fields");
    res.status(400).send({
      message: "Code and description are required!",
    });
    return;
  }

  const major = {
    code: req.body.code,
    description: req.body.description,
    type: req.body.type ? String(req.body.type).slice(0, 10) : null,
    departmentId: req.body.departmentId || null,
  };

  logger.debug(`Creating major: ${major.code}`);

  Major.create(major)
    .then((data) => {
      return Major.findByPk(data.id, { include: includeRelations });
    })
    .then((data) => {
      logger.info(`Major created successfully: ${data.id} - ${data.code}`);
      res.send(data);
    })
    .catch((err) => {
      logger.error(`Error creating major: ${err.message}`);
      res.status(500).send({
        message: err.message || "Some error occurred while creating the Major.",
      });
    });
};

// Retrieve all Majors from the database
exports.findAll = (req, res) => {
  logger.debug("Fetching all majors");

  Major.findAll({
    include: includeRelations,
    order: [["code", "ASC"]],
  })
    .then((data) => {
      logger.info(`Retrieved ${data.length} majors`);
      res.send(data);
    })
    .catch((err) => {
      logger.error(`Error retrieving majors: ${err.message}`);
      res.status(500).send({
        message: err.message || "Some error occurred while retrieving majors.",
      });
    });
};

// Find a single Major with an id
exports.findOne = (req, res) => {
  const id = req.params.id;
  logger.debug(`Finding major with id: ${id}`);

  Major.findByPk(id, { include: includeRelations })
    .then((data) => {
      if (data) {
        logger.info(`Major found: ${id}`);
        res.send(data);
      } else {
        logger.warn(`Major not found with id: ${id}`);
        res.status(404).send({
          message: `Cannot find Major with id=${id}.`,
        });
      }
    })
    .catch((err) => {
      logger.error(`Error retrieving major ${id}: ${err.message}`);
      res.status(500).send({
        message: "Error retrieving Major with id=" + id,
      });
    });
};

// Update a Major by the id in the request
exports.update = async (req, res) => {
  const id = req.params.id;
  const payload = {
    code: req.body.code,
    description: req.body.description,
    type: req.body.type ? String(req.body.type).slice(0, 10) : null,
    departmentId: req.body.departmentId || null,
  };

  try {
    logger.debug(`Updating major ${id} with data: ${JSON.stringify(payload)}`);
    const major = await Major.findByPk(id);
    if (!major) {
      logger.warn(`Major not found with id: ${id}`);
      return res.status(404).send({
        message: `Cannot find Major with id=${id}.`,
      });
    }
    await major.update(payload);
    const updated = await Major.findByPk(id, { include: includeRelations });
    logger.info(`Major ${id} updated successfully`);
    res.send(updated);
  } catch (err) {
    logger.error(`Error updating major ${id}: ${err.message}`);
    res.status(500).send({
      message: "Error updating Major with id=" + id,
    });
  }
};

// Delete a Major with the specified id in the request
exports.delete = (req, res) => {
  const id = req.params.id;

  logger.debug(`Attempting to delete major: ${id}`);

  Major.destroy({
    where: { id: id },
  })
    .then((num) => {
      if (num == 1) {
        logger.info(`Major ${id} deleted successfully`);
        res.send({
          message: "Major was deleted successfully!",
        });
      } else {
        logger.warn(`Cannot delete major ${id} - not found`);
        res.send({
          message: `Cannot delete Major with id=${id}. Maybe Major was not found!`,
        });
      }
    })
    .catch((err) => {
      logger.error(`Error deleting major ${id}: ${err.message}`);
      res.status(500).send({
        message: "Could not delete Major with id=" + id,
      });
    });
};

export default exports;
