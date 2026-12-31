-- ==========================================
-- 1. CREATE DATABASE
-- ==========================================

CREATE DATABASE course_management;

USE course_management;

SHOW DATABASES;


-- ==========================================
-- 2. USERS TABLE
-- ==========================================

CREATE TABLE users (
    user_id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(15),
    designation VARCHAR(100),
    role ENUM('Admin', 'Staff') NOT NULL,
    status ENUM('active', 'inactive') NOT NULL DEFAULT 'active'
);


-- ==========================================
-- 3. COURSES TABLE
-- ==========================================

CREATE TABLE courses (
    course_id INT PRIMARY KEY AUTO_INCREMENT,
    course_name VARCHAR(150) NOT NULL,
    description TEXT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_planned_hours DECIMAL(8,2) NOT NULL,
    status ENUM('upcoming', 'ongoing', 'completed')
        NOT NULL DEFAULT 'upcoming',

    CONSTRAINT chk_course_dates
        CHECK (end_date >= start_date),

    CONSTRAINT chk_course_hours
        CHECK (total_planned_hours > 0)
);


-- ==========================================
-- 4. MODULES TABLE
-- ==========================================

CREATE TABLE modules (
    module_id INT PRIMARY KEY AUTO_INCREMENT,
    course_id INT NOT NULL,
    module_name VARCHAR(150) NOT NULL,
    description TEXT,
    planned_hours DECIMAL(8,2) NOT NULL,
    status ENUM('upcoming', 'ongoing', 'completed')
        NOT NULL DEFAULT 'upcoming',

    CONSTRAINT fk_module_course
        FOREIGN KEY (course_id)
        REFERENCES courses(course_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT chk_module_hours
        CHECK (planned_hours > 0)
);


-- ==========================================
-- 5. WEEKLY SCHEDULES TABLE
-- ==========================================

CREATE TABLE weekly_schedules (
    weekly_schedule_id INT PRIMARY KEY AUTO_INCREMENT,
    course_id INT NOT NULL,
    module_id INT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    working_days JSON NOT NULL,
    sessions JSON NOT NULL,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_weekly_course
        FOREIGN KEY (course_id)
        REFERENCES courses(course_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_weekly_module
        FOREIGN KEY (module_id)
        REFERENCES modules(module_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_weekly_creator
        FOREIGN KEY (created_by)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT chk_weekly_dates
        CHECK (end_date >= start_date)
);


-- ==========================================
-- 6. SCHEDULES TABLE
-- CORRECTION 1: REMOVED staff_id
-- ==========================================

CREATE TABLE schedules (
    schedule_id INT PRIMARY KEY AUTO_INCREMENT,
    course_id INT NOT NULL,
    module_id INT NOT NULL,
    schedule_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    session_type ENUM('theory', 'lab', 'practical') NOT NULL,
    topic VARCHAR(255),
    status ENUM('scheduled', 'completed', 'missed', 'cancelled')
        NOT NULL DEFAULT 'scheduled',
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    weekly_schedule_id INT NULL,

    CONSTRAINT fk_schedule_course
        FOREIGN KEY (course_id)
        REFERENCES courses(course_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_schedule_module
        FOREIGN KEY (module_id)
        REFERENCES modules(module_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_schedule_creator
        FOREIGN KEY (created_by)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_schedule_weekly
        FOREIGN KEY (weekly_schedule_id)
        REFERENCES weekly_schedules(weekly_schedule_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT chk_schedule_time
        CHECK (end_time > start_time)
);


-- ==========================================
-- 7. SCHEDULE STAFF TABLE
-- MULTIPLE STAFF ASSIGNMENTS
-- ==========================================

CREATE TABLE schedule_staff (
    schedule_id INT NOT NULL,
    staff_id INT NOT NULL,

    PRIMARY KEY (schedule_id, staff_id),

    CONSTRAINT fk_ss_schedule
        FOREIGN KEY (schedule_id)
        REFERENCES schedules(schedule_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_ss_staff
        FOREIGN KEY (staff_id)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);


-- ==========================================
-- 8. TEACHING LOGS TABLE
-- CORRECTION 2: COMPOSITE FOREIGN KEY
-- ==========================================

CREATE TABLE teaching_logs (
    log_id INT PRIMARY KEY AUTO_INCREMENT,
    schedule_id INT NOT NULL,
    staff_id INT NOT NULL,
    topics_covered TEXT NOT NULL,
    actual_start_time TIME NOT NULL,
    actual_end_time TIME NOT NULL,
    hours_completed DECIMAL(5,2) NOT NULL,
    remarks TEXT,
    status ENUM('pending', 'approved', 'rejected')
        NOT NULL DEFAULT 'pending',
    reviewed_by INT,
    rejection_reason TEXT,
    reviewed_at TIMESTAMP NULL,
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_log_assigned_staff
        FOREIGN KEY (schedule_id, staff_id)
        REFERENCES schedule_staff(schedule_id, staff_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_log_reviewer
        FOREIGN KEY (reviewed_by)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT uq_schedule_staff
        UNIQUE (schedule_id, staff_id),

    CONSTRAINT chk_log_hours
        CHECK (hours_completed > 0),

    CONSTRAINT chk_log_time
        CHECK (actual_end_time > actual_start_time)
);


-- ==========================================
-- 9. INSERT USERS
-- ==========================================

INSERT INTO users
(user_id, name, email, password, phone, designation, role, status)
VALUES
(1, 'Admin', 'admin@example.com',
'123456', '9876543210', 'System Administrator', 'Admin', 'active'),

(2, 'Shreyas', 'shreyas@example.com',
'123456', '9876543211', 'Teaching Staff', 'Staff', 'active'),

(3, 'Rahul', 'rahul@example.com',
'123456', '9876543212', 'Senior Teaching Staff', 'Staff', 'active'),

(4, 'Priya', 'priya@example.com',
'123456', '9876543213', 'Teaching Staff', 'Staff', 'active');


-- ==========================================
-- 10. INSERT COURSES
-- ==========================================

INSERT INTO courses
(course_id, course_name, description, start_date, end_date,
 total_planned_hours, status)
VALUES
(1, 'MERN Stack Development',
 'Complete MERN Stack Course',
 '2027-01-04', '2027-03-31', 120, 'upcoming'),

(2, 'Java Full Stack Development',
 'Complete Java Full Stack Course',
 '2027-01-10', '2027-04-30', 150, 'upcoming'),

(3, 'Python Programming',
 'Python Programming Fundamentals',
 '2027-01-15', '2027-03-15', 80, 'upcoming');


-- ==========================================
-- 11. INSERT MODULES
-- ==========================================

INSERT INTO modules
(module_id, course_id, module_name, description, planned_hours, status)
VALUES
(1, 1, 'Introduction to React',
 'React fundamentals and components', 25, 'upcoming'),

(2, 1, 'Node.js and Express',
 'Backend development using Node.js', 30, 'upcoming'),

(3, 1, 'MongoDB',
 'Database management using MongoDB', 20, 'upcoming'),

(4, 2, 'Core Java',
 'Java programming fundamentals', 30, 'upcoming'),

(5, 3, 'Python Basics',
 'Introduction to Python programming', 20, 'upcoming');


-- ==========================================
-- 12. INSERT WEEKLY SCHEDULES
-- ==========================================

INSERT INTO weekly_schedules
(weekly_schedule_id, course_id, module_id, start_date, end_date,
 working_days, sessions, created_by)
VALUES
(
    1,
    1,
    1,
    '2027-01-04',
    '2027-01-09',

    '["monday","tuesday","wednesday","thursday","friday","saturday"]',

    '[
        {
            "staffIds":[2],
            "startTime":"10:00",
            "endTime":"12:00",
            "sessionType":"theory",
            "topic":"React Theory"
        },
        {
            "staffIds":[3,4],
            "startTime":"12:00",
            "endTime":"14:00",
            "sessionType":"lab",
            "topic":"React Practical"
        }
    ]',

    1
);


-- ==========================================
-- 13. INSERT DAILY SCHEDULES
-- staff_id REMOVED FROM INSERT
-- ==========================================

INSERT INTO schedules
(schedule_id, course_id, module_id, schedule_date,
 start_time, end_time, session_type, topic,
 status, created_by, weekly_schedule_id)
VALUES
(1, 1, 1, '2027-01-04',
 '10:00:00', '12:00:00', 'theory',
 'Introduction to React', 'scheduled', 1, 1),

(2, 1, 1, '2027-01-04',
 '12:00:00', '14:00:00', 'lab',
 'React Components Practical', 'scheduled', 1, 1),

(3, 1, 1, '2027-01-05',
 '10:00:00', '12:00:00', 'theory',
 'React Props and State', 'scheduled', 1, 1),

(4, 1, 2, '2027-01-11',
 '10:00:00', '12:00:00', 'theory',
 'Introduction to Node.js', 'scheduled', 1, NULL),

(5, 2, 4, '2027-01-12',
 '14:00:00', '16:00:00', 'practical',
 'Core Java Practical', 'scheduled', 1, NULL);


-- ==========================================
-- 14. INSERT SCHEDULE STAFF ASSIGNMENTS
-- ==========================================

INSERT INTO schedule_staff
(schedule_id, staff_id)
VALUES
(1, 2),
(2, 3),
(2, 4),
(3, 4),
(4, 2),
(5, 3);


-- ==========================================
-- 15. INSERT TEACHING LOGS
-- ONLY ASSIGNED STAFF CAN HAVE LOGS
-- ==========================================

INSERT INTO teaching_logs
(log_id, schedule_id, staff_id, topics_covered,
 actual_start_time, actual_end_time, hours_completed,
 remarks, status, reviewed_by, rejection_reason,
 reviewed_at, submitted_at)
VALUES
(1, 1, 2, 'React Introduction and JSX',
 '10:00:00', '12:00:00', 2.00,
 'Completed React introduction successfully',
 'approved', 1, NULL,
 '2027-01-04 13:00:00', '2027-01-04 12:15:00'),

(2, 2, 3, 'React Components and Props',
 '12:00:00', '14:00:00', 2.00,
 'Completed practical session',
 'pending', NULL, NULL,
 NULL, '2027-01-04 14:15:00'),

(3, 2, 4, 'React Components Practical',
 '12:00:00', '14:00:00', 2.00,
 'Practical exercises completed',
 'rejected', 1,
 'Please provide more details about topics covered.',
 '2027-01-04 15:00:00', '2027-01-04 14:15:00');


-- ==========================================
-- 16. VERIFY ALL TABLES
-- ==========================================

SHOW TABLES;


-- ==========================================
-- 17. DISPLAY ALL RECORDS
-- ==========================================

SELECT * FROM users;

SELECT * FROM courses;

SELECT * FROM modules;

SELECT * FROM weekly_schedules;

SELECT * FROM schedules;

SELECT * FROM schedule_staff;

SELECT * FROM teaching_logs;