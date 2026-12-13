import Sequelize from "sequelize";
import SequelizeInstance from "../config/sequelizeInstance.js";

const Major = SequelizeInstance.define("major", {
  id: {
    type: Sequelize.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  code: {
    type: Sequelize.STRING,
    allowNull: false,
    unique: true,
  },
  description: {
    type: Sequelize.STRING,
    allowNull: false,
  },
  type: {
    type: Sequelize.STRING(10),
    allowNull: true,
  },
  departmentId: {
    type: Sequelize.INTEGER,
    allowNull: true,
  },
});

export default Major;
