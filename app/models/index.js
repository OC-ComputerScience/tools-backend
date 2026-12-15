import dbConfig from "../config/db.config.js";
import { Sequelize } from "sequelize";
import sequelize from "../config/sequelizeInstance.js";

// Models
import User from "./user.model.js";
import Session from "./session.model.js";
import Course from "./course.model.js";
import Section from "./section.model.js";
import AssignedCourse from "./assignedCourse.model.js";
import MeetingTime from "./meetingTime.model.js";
import Major from "./major.model.js";
import SemesterPlan from "./semesterPlan.model.js";
import Role from "./role.model.js";
import UserRole from "./userRole.model.js";
import UserSection from "./userSection.model.js";
import MenuOption from "./menuOption.model.js";
import RoleMenuOption from "./roleMenuOption.model.js";
import University from "./university.model.js";
import UniversityCourse from "./universityCourse.model.js";
import UniversityOutcome from "./universityOutcome.model.js";
import Department from "./department.model.js";
import DepartmentChair from "./departmentChair.model.js";
import College from "./college.model.js";
import DepartmentOutcome from "./departmentOutcome.model.js";
import DepartmentOutcomeUniversityOutcome from "./departmentOutcomeUniversityOutcome.model.js";
import MajorOutcome from "./majorOutcome.model.js";
import MajorOutcomeUniversityOutcome from "./majorOutcomeUniversityOutcome.model.js";
import Assignment from "./assignment.model.js";
import AssignmentMajorOutcome from "./assignmentMajorOutcome.model.js";
import AssignmentGrade from "./assignmentGrade.model.js";
import AssessmentScore from "./assessmentScore.model.js";
import UniversityTranscript from "./universityTranscript.model.js";
import TranscriptCourse from "./transcriptCourse.model.js";
import Semester from "./semester.model.js";
import Catalog from "./catalog.model.js";
import PrefixKeyword from "./prefixKeyword.model.js";
import SectionLocation from "./sectionLocation.model.js";

const db = {};
db.Sequelize = Sequelize;
db.sequelize = sequelize;

db.user = User;
db.session = Session;
db.course = Course;
db.section = Section;
db.assignedCourse = AssignedCourse;
db.meetingTime = MeetingTime;
db.major = Major;
db.semesterPlan = SemesterPlan;
db.role = Role;
db.userRole = UserRole;
db.userSection = UserSection;
db.menuOption = MenuOption;
db.roleMenuOption = RoleMenuOption;
db.University = University;
db.UniversityCourse = UniversityCourse;
db.UniversityOutcome = UniversityOutcome;
db.Department = Department;
db.DepartmentChair = DepartmentChair;
db.College = College;
db.DepartmentOutcome = DepartmentOutcome;
db.DepartmentOutcomeUniversityOutcome = DepartmentOutcomeUniversityOutcome;
db.MajorOutcome = MajorOutcome;
db.MajorOutcomeUniversityOutcome = MajorOutcomeUniversityOutcome;
db.Assignment = Assignment;
db.AssignmentMajorOutcome = AssignmentMajorOutcome;
db.AssignmentGrade = AssignmentGrade;
db.AssessmentScore = AssessmentScore;
db.UniversityTranscript = UniversityTranscript;
db.TranscriptCourse = TranscriptCourse;
db.Semester = Semester;
db.Catalog = Catalog;
db.PrefixKeyword = PrefixKeyword;
db.SectionLocation = SectionLocation;

// Foreign key for session
db.user.hasMany(
  db.session,
  { as: "session" },
  { foreignKey: { allowNull: false }, onDelete: "CASCADE" }
);
db.session.belongsTo(
  db.user,
  { as: "user" },
  { foreignKey: { allowNull: false }, onDelete: "CASCADE" }
);

// Note: Course model is a master catalog table (code, number, description)
// It does not have relationships with users, semesters, assignedCourses, or meetingTimes
// Those relationships are handled by the Section model

// Foreign key relationships for Section
db.Semester.hasMany(db.section, { as: "sections", foreignKey: "semesterId", onDelete: "CASCADE" });
db.section.belongsTo(db.Semester, { as: "semester", foreignKey: "semesterId" });

// Section relationships with AssignedCourse
db.section.hasMany(db.assignedCourse, { as: "assignedSections", foreignKey: "sectionId", onDelete: "CASCADE" });
db.section.hasMany(db.assignedCourse, { as: "assignedToSections", foreignKey: "assignedSectionId", onDelete: "CASCADE" });
db.assignedCourse.belongsTo(db.section, { as: "section", foreignKey: "sectionId" });
db.assignedCourse.belongsTo(db.section, { as: "assignedSection", foreignKey: "assignedSectionId" });

// Section relationships with MeetingTime
db.section.hasMany(db.meetingTime, { as: "meetingTimes", foreignKey: "sectionId", onDelete: "CASCADE" });
db.meetingTime.belongsTo(db.section, { as: "section", foreignKey: "sectionId" });

// Section relationships with SectionLocation
db.section.hasMany(db.SectionLocation, { as: "locations", foreignKey: "sectionId", onDelete: "CASCADE" });
db.SectionLocation.belongsTo(db.section, { as: "section", foreignKey: "sectionId" });

// Foreign key relationships for Major
db.Department.hasMany(db.major, { foreignKey: "departmentId" });
db.major.belongsTo(db.Department, { foreignKey: "departmentId" });

// Foreign key relationships for SemesterPlan
db.major.hasMany(
  db.semesterPlan,
  { as: "semesterPlans", foreignKey: "majorId" },
  { onDelete: "CASCADE" }
);
db.semesterPlan.belongsTo(
  db.major,
  { as: "major", foreignKey: "majorId" }
);

db.course.hasMany(
  db.semesterPlan,
  { as: "semesterPlans", foreignKey: "courseId" },
  { onDelete: "CASCADE" }
);
db.semesterPlan.belongsTo(
  db.course,
  { as: "course", foreignKey: "courseId" }
);

// Many-to-many relationship between User and Role
db.user.belongsToMany(db.role, {
  through: db.userRole,
  as: "roles",
  foreignKey: "userId",
  otherKey: "roleId",
  onDelete: "CASCADE",
});
db.role.belongsToMany(db.user, {
  through: db.userRole,
  as: "users",
  foreignKey: "roleId",
  otherKey: "userId",
  onDelete: "CASCADE",
});

// Many-to-many relationship between Role and MenuOption
db.role.belongsToMany(db.menuOption, {
  through: db.roleMenuOption,
  as: "menuOptions",
  foreignKey: "roleId",
  otherKey: "menuOptionId",
  onDelete: "CASCADE",
});
db.menuOption.belongsToMany(db.role, {
  through: db.roleMenuOption,
  as: "roles",
  foreignKey: "menuOptionId",
  otherKey: "roleId",
  onDelete: "CASCADE",
});

// Many-to-many relationship between User and Section (via user_sections join table)
db.user.belongsToMany(db.section, {
  through: db.userSection,
  as: "mappedSections",
  foreignKey: "userId",
  otherKey: "sectionId",
  onDelete: "CASCADE",
});
db.section.belongsToMany(db.user, {
  through: db.userSection,
  as: "mappedUsers",
  foreignKey: "sectionId",
  otherKey: "userId",
  onDelete: "CASCADE",
});

// Direct relationships for UserSection join table
db.userSection.belongsTo(db.user, { as: "user", foreignKey: "userId" });
db.userSection.belongsTo(db.section, { as: "section", foreignKey: "sectionId" });
db.user.hasMany(db.userSection, { as: "userSections", foreignKey: "userId" });
db.section.hasMany(db.userSection, { as: "sectionUsers", foreignKey: "sectionId" });
// Define relationships
db.University.hasMany(db.UniversityCourse, { foreignKey: 'universityId' });
db.University.hasMany(db.UniversityOutcome, { foreignKey: 'universityId' });
db.University.hasMany(db.Department, { foreignKey: 'universityId' });
db.University.hasMany(db.College, { foreignKey: 'universityId' });
db.University.hasMany(db.UniversityTranscript, { foreignKey: 'universityId' });

db.course.hasMany(db.TranscriptCourse, { foreignKey: 'courseId', as: 'transcriptCourses' });

db.TranscriptCourse.belongsTo(db.UniversityTranscript, { foreignKey: 'universityTranscriptId' });
db.TranscriptCourse.belongsTo(db.UniversityCourse, { foreignKey: 'universityCourseId' });
db.TranscriptCourse.belongsTo(db.course, { foreignKey: 'courseId', as: 'course' });
db.TranscriptCourse.belongsTo(db.Semester, { foreignKey: 'semesterId' });

db.UniversityCourse.belongsTo(db.University, { foreignKey: 'universityId' });
db.UniversityOutcome.belongsTo(db.University, { foreignKey: 'universityId' });
db.Department.belongsTo(db.University, { foreignKey: 'universityId' });
db.College.belongsTo(db.University, { foreignKey: 'universityId' });
db.Department.belongsTo(db.College, { foreignKey: 'collegeId' });
db.College.hasMany(db.Department, { foreignKey: 'collegeId' });
db.University.belongsTo(db.user, { foreignKey: 'provostUserId', as: 'provost' });
db.user.hasMany(db.University, { foreignKey: 'provostUserId', as: 'provostUniversities' });
db.College.belongsTo(db.user, { foreignKey: 'deanUserId', as: 'dean' });
db.user.hasMany(db.College, { foreignKey: 'deanUserId', as: 'deanColleges' });
db.Department.belongsToMany(db.user, {
  through: { model: db.DepartmentChair, unique: false },
  as: "chairs",
  foreignKey: "departmentId",
  otherKey: "userId",
  onDelete: "CASCADE",
});
db.user.belongsToMany(db.Department, {
  through: { model: db.DepartmentChair, unique: false },
  as: "chairedDepartments",
  foreignKey: "userId",
  otherKey: "departmentId",
  onDelete: "CASCADE",
});
db.Department.hasMany(db.DepartmentOutcome, { foreignKey: 'departmentId' });
db.DepartmentOutcome.belongsTo(db.Department, { foreignKey: 'departmentId' });
db.DepartmentOutcome.belongsToMany(db.UniversityOutcome, {
  through: { model: db.DepartmentOutcomeUniversityOutcome, unique: false },
  as: "universityOutcomes",
  foreignKey: "departmentOutcomeId",
  otherKey: "universityOutcomeId",
  onDelete: "CASCADE",
});
db.UniversityOutcome.belongsToMany(db.DepartmentOutcome, {
  through: { model: db.DepartmentOutcomeUniversityOutcome, unique: false },
  as: "departmentOutcomes",
  foreignKey: "universityOutcomeId",
  otherKey: "departmentOutcomeId",
  onDelete: "CASCADE",
});
db.major.hasMany(db.MajorOutcome, { foreignKey: "majorId" });
db.MajorOutcome.belongsTo(db.major, { foreignKey: "majorId" });
db.MajorOutcome.belongsToMany(db.UniversityOutcome, {
  through: { model: db.MajorOutcomeUniversityOutcome, unique: false },
  as: "universityOutcomes",
  foreignKey: "majorOutcomeId",
  otherKey: "universityOutcomeId",
  onDelete: "CASCADE",
});
db.UniversityOutcome.belongsToMany(db.MajorOutcome, {
  through: { model: db.MajorOutcomeUniversityOutcome, unique: false },
  as: "majorOutcomes",
  foreignKey: "universityOutcomeId",
  otherKey: "majorOutcomeId",
  onDelete: "CASCADE",
});
db.Department.hasMany(db.Assignment, { foreignKey: 'departmentId' });
db.Assignment.belongsTo(db.Department, { foreignKey: 'departmentId' });
db.course.hasMany(db.Assignment, { foreignKey: 'courseId', as: 'assignments' });
db.Assignment.belongsTo(db.course, { foreignKey: 'courseId', as: 'course' });
db.Assignment.belongsToMany(db.MajorOutcome, {
  through: { model: db.AssignmentMajorOutcome, unique: false },
  as: "majorOutcomes",
  foreignKey: "assignmentId",
  otherKey: "majorOutcomeId",
  onDelete: "CASCADE",
});
db.MajorOutcome.belongsToMany(db.Assignment, {
  through: { model: db.AssignmentMajorOutcome, unique: false },
  as: "assignments",
  foreignKey: "majorOutcomeId",
  otherKey: "assignmentId",
  onDelete: "CASCADE",
});
db.UniversityOutcome.hasMany(db.Assignment, { foreignKey: 'universityOutcomeId' });
db.Assignment.belongsTo(db.UniversityOutcome, { foreignKey: 'universityOutcomeId' });
db.section.hasMany(db.AssignmentGrade, { foreignKey: 'sectionId', as: 'assignmentGrades' });
db.AssignmentGrade.belongsTo(db.section, { foreignKey: 'sectionId', as: 'section' });
db.Assignment.hasMany(db.AssignmentGrade, { foreignKey: 'assignmentId', as: 'grades' });
db.AssignmentGrade.belongsTo(db.Assignment, { foreignKey: 'assignmentId', as: 'assignment' });
db.UniversityCourse.belongsTo(db.course, { foreignKey: 'courseId', as: 'course' });
db.UniversityCourse.hasMany(db.TranscriptCourse, { foreignKey: 'universityCourseId' });

// Course (master catalog) has many UniversityCourses
db.course.hasMany(db.UniversityCourse, { foreignKey: 'courseId', as: 'universityCourses' });

db.UniversityTranscript.hasMany(db.TranscriptCourse, { foreignKey: 'universityTranscriptId' })
db.UniversityTranscript.belongsTo(db.University, { foreignKey: 'universityId' });

// Catalog relationships
db.Catalog.belongsTo(db.Semester, { foreignKey: 'startSemesterId', as: 'startSemester' });
db.Catalog.belongsTo(db.Semester, { foreignKey: 'endSemesterId', as: 'endSemester' });

// Semester relationships
db.Semester.hasMany(db.TranscriptCourse, { foreignKey: 'semesterId' });
db.Semester.hasMany(db.Catalog, { foreignKey: 'startSemesterId', as: 'startCatalogs' });
db.Semester.hasMany(db.Catalog, { foreignKey: 'endSemesterId', as: 'endCatalogs' });


export default db;

