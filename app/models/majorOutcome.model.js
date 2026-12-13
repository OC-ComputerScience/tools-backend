import Sequelize from "sequelize";
import SequelizeInstance from "../config/sequelizeInstance.js";

const MajorOutcome = SequelizeInstance.define("majorOutcome", {
  id: {
    type: Sequelize.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  majorId: {
    type: Sequelize.INTEGER,
    allowNull: false,
  },
  number: {
    type: Sequelize.STRING,
    allowNull: false,
  },
  name: {
    type: Sequelize.STRING,
    allowNull: false,
  },
  description: {
    type: Sequelize.TEXT,
    allowNull: false,
  },
  level: {
    type: Sequelize.ENUM("undergraduate", "graduate"),
    allowNull: false,
    defaultValue: "undergraduate",
  },
  effectiveDate: {
    type: Sequelize.DATEONLY,
    allowNull: false,
  },
  endDate: {
    type: Sequelize.DATEONLY,
    allowNull: true,
  },
}, {
  timestamps: true,
  tableName: "major_outcomes",
});

export default MajorOutcome;
