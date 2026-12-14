import Sequelize from "sequelize";
import SequelizeInstance from "../config/sequelizeInstance.js";

const AssignmentMajorOutcome = SequelizeInstance.define(
  "assignmentMajorOutcome",
  {
    id: {
      type: Sequelize.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    assignmentId: {
      type: Sequelize.INTEGER,
      allowNull: false,
    },
    majorOutcomeId: {
      type: Sequelize.INTEGER,
      allowNull: false,
    },
  },
  {
    timestamps: true,
    tableName: "assignment_major_outcomes",
    indexes: [
      {
        unique: true,
        name: "assignment_major_outcome_unique",
        fields: ["assignmentId", "majorOutcomeId"],
      },
    ],
  }
);

export default AssignmentMajorOutcome;
