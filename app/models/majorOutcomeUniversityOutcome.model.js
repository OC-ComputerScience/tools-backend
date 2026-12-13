import Sequelize from "sequelize";
import SequelizeInstance from "../config/sequelizeInstance.js";

const MajorOutcomeUniversityOutcome = SequelizeInstance.define(
  "majorOutcomeUniversityOutcome",
  {
    id: {
      type: Sequelize.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    majorOutcomeId: {
      type: Sequelize.INTEGER,
      allowNull: false,
    },
    universityOutcomeId: {
      type: Sequelize.INTEGER,
      allowNull: false,
    },
  },
  {
    timestamps: true,
    tableName: "major_outcome_university_outcomes",
    indexes: [
      {
        unique: true,
        name: "major_outcome_univ_outcome_unique",
        fields: ["majorOutcomeId", "universityOutcomeId"],
      },
    ],
  }
);

export default MajorOutcomeUniversityOutcome;
