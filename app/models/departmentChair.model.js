import Sequelize from "sequelize";
import SequelizeInstance from "../config/sequelizeInstance.js";

const DepartmentChair = SequelizeInstance.define(
  "departmentChair",
  {
    id: {
      type: Sequelize.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    departmentId: {
      type: Sequelize.INTEGER,
      allowNull: false,
    },
    userId: {
      type: Sequelize.INTEGER,
      allowNull: false,
    },
  },
  {
    timestamps: true,
    tableName: "department_chairs",
    indexes: [
      {
        unique: true,
        name: "department_chair_unique",
        fields: ["departmentId", "userId"],
      },
    ],
  }
);

export default DepartmentChair;
