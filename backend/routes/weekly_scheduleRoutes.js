const express = require('express')
const { success, error } = require('../utils/util')
const db = require('../utils/dbConnection')
const { authenticate, authorize } = require('../middleware/authMiddleware')

const router = express.Router()


// ==========================================
// GENERATE WORKING DATES
// ==========================================

const generateDates = (startDate, endDate, workingDays) => {

    const dates = []

    const dayNames = [
        'sunday',
        'monday',
        'tuesday',
        'wednesday',
        'thursday',
        'friday',
        'saturday'
    ]

    const selectedDays = workingDays.map(day =>
        day.trim().toLowerCase()
    )

    let currentDate = new Date(startDate + 'T00:00:00Z')
    const lastDate = new Date(endDate + 'T00:00:00Z')

    while (currentDate <= lastDate) {

        const day = dayNames[currentDate.getUTCDay()]

        if (selectedDays.includes(day)) {
            dates.push(currentDate.toISOString().split('T')[0])
        }

        currentDate.setUTCDate(currentDate.getUTCDate() + 1)
    }

    return dates
}


// ==========================================
// POST - ADD WEEKLY SCHEDULE
// Admin only
// URL: http://localhost:4444/weekly/add
// ==========================================

/*
JSON BODY:

{
    "courseId": 1,
    "moduleId": 1,
    "startDate": "2027-01-18",
    "endDate": "2027-01-22",
    "workingDays": [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday"
    ],
    "sessions": [
        {
            "startTime": "10:00:00",
            "endTime": "12:00:00",
            "sessionType": "theory",
            "topic": "Introduction to React",
            "staffIds": [1]
        },
        {
            "startTime": "14:00:00",
            "endTime": "16:00:00",
            "sessionType": "lab",
            "topic": "React Components Practical",
            "staffIds": [1, 2]
        }
    ]
}
*/

router.post("/add", authenticate, authorize('Admin'), async (req, res) => {

    const {
        courseId,
        moduleId,
        startDate,
        endDate,
        workingDays,
        sessions
    } = req.body

    // Validate required fields
    if (!courseId || !moduleId || !startDate || !endDate ||
        !Array.isArray(workingDays) || !Array.isArray(sessions) ||
        workingDays.length === 0 || sessions.length === 0) {

        return res.json(error("All fields are required"))
    }

    // Validate sessions
    for (let session of sessions) {

        if (!session.startTime || !session.endTime ||
            !session.sessionType || !session.topic ||
            !Array.isArray(session.staffIds) ||
            session.staffIds.length === 0) {

            return res.json(error("Invalid session details"))
        }
    }

    const start = new Date(startDate + 'T00:00:00Z')
    const end = new Date(endDate + 'T00:00:00Z')

    const days = (end - start) / (1000 * 60 * 60 * 24) + 1

    if (isNaN(days) || days < 1 || days > 7) {
        return res.json(error("Weekly plan must cover up to 7 consecutive days"))
    }

    const dates = generateDates(startDate, endDate, workingDays)

    if (dates.length === 0) {
        return res.json(error("No working days found"))
    }

    const connection = await db.getConnection()

    try {

        await connection.beginTransaction()

        // Insert weekly schedule
        const sql = `INSERT INTO weekly_schedules
        (course_id, module_id, start_date, end_date, working_days, sessions, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)`

        const [result] = await connection.execute(sql, [
            courseId,
            moduleId,
            startDate,
            endDate,
            JSON.stringify(workingDays),
            JSON.stringify(sessions),
            req.user.id
        ])

        let sessionCount = 0
        let assignmentCount = 0

        // Generate daily schedules
        for (let date of dates) {

            for (let session of sessions) {

                const sql2 = `INSERT INTO schedules
                (course_id, module_id, schedule_date, start_time, end_time,
                session_type, topic, status, created_by, weekly_schedule_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?)`

                const [scheduleResult] = await connection.execute(sql2, [
                    courseId,
                    moduleId,
                    date,
                    session.startTime,
                    session.endTime,
                    session.sessionType,
                    session.topic,
                    req.user.id,
                    result.insertId
                ])

                sessionCount++

                // Assign staff
                for (let staffId of session.staffIds) {

                    await connection.execute(
                        `INSERT INTO schedule_staff (schedule_id, staff_id)
                        VALUES (?, ?)`,
                        [scheduleResult.insertId, staffId]
                    )

                    assignmentCount++
                }
            }
        }

        await connection.commit()

        res.json(success({
            message: "Weekly schedule created successfully",
            weeklyScheduleId: result.insertId,
            generatedSessions: sessionCount,
            staffAssignments: assignmentCount
        }))

    }
    catch (err) {

        await connection.rollback()
        res.json(error(err.message))

    }
    finally {
        connection.release()
    }

})


// ==========================================
// GET - ALL WEEKLY SCHEDULES
// Admin only
// URL: http://localhost:4444/weekly/all
// ==========================================

/*
JSON BODY: Not required

Method: GET
*/

router.get("/all", authenticate, authorize('Admin'), async (req, res) => {

    try {

        const sql = `SELECT * FROM weekly_schedules`

        const [rows] = await db.execute(sql)

        res.json(success(rows))

    }
    catch (err) {
        res.json(error(err.message))
    }

})


// ==========================================
// GET - WEEKLY SCHEDULE BY ID
// Admin only
// URL: http://localhost:4444/weekly/1
// ==========================================

/*
JSON BODY: Not required

Method: GET

Example ID: 1
*/

router.get("/:weeklyScheduleId", authenticate, authorize('Admin'), async (req, res) => {

    try {

        const sql = `SELECT
        w.*,
        s.schedule_id,
        s.schedule_date,
        s.start_time,
        s.end_time,
        s.session_type,
        s.topic,
        s.status,
        GROUP_CONCAT(u.name) AS staff_names

        FROM weekly_schedules w

        LEFT JOIN schedules s
        ON w.weekly_schedule_id = s.weekly_schedule_id

        LEFT JOIN schedule_staff ss
        ON s.schedule_id = ss.schedule_id

        LEFT JOIN users u
        ON ss.staff_id = u.user_id

        WHERE w.weekly_schedule_id = ?

        GROUP BY w.weekly_schedule_id, s.schedule_id`

        const [rows] = await db.execute(sql, [
            req.params.weeklyScheduleId
        ])

        if (rows.length > 0) {
            res.json(success(rows))
        }
        else {
            res.json(error("Weekly schedule not found"))
        }

    }
    catch (err) {
        res.json(error(err.message))
    }

})


// ==========================================
// PUT - UPDATE WEEKLY SCHEDULE
// Admin only
// URL: http://localhost:4444/weekly/4
// ==========================================

/*
JSON BODY:

{
    "courseId": 1,
    "moduleId": 1,
    "startDate": "2027-01-11",
    "endDate": "2027-01-16",
    "workingDays": [
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday"
    ],
    "sessions": [
        {
            "startTime": "10:00:00",
            "endTime": "12:00:00",
            "sessionType": "theory",
            "topic": "React Advanced Theory",
            "staffIds": [2]
        },
        {
            "startTime": "12:00:00",
            "endTime": "14:00:00",
            "sessionType": "lab",
            "topic": "React Advanced Practical",
            "staffIds": [3, 4]
        }
    ]
}
*/

router.put("/:weeklyScheduleId", authenticate, authorize('Admin'), async (req, res) => {

    const {
        courseId,
        moduleId,
        startDate,
        endDate,
        workingDays,
        sessions
    } = req.body

    const weeklyScheduleId = req.params.weeklyScheduleId

    const connection = await db.getConnection()

    try {

        // Check weekly schedule exists
        const [check] = await connection.execute(
            "SELECT * FROM weekly_schedules WHERE weekly_schedule_id = ?",
            [weeklyScheduleId]
        )

        if (check.length === 0) {
            return res.json(error("Weekly schedule not found"))
        }

        // Validate fields
        if (!courseId || !moduleId || !startDate || !endDate ||
            !Array.isArray(workingDays) || !Array.isArray(sessions) ||
            workingDays.length === 0 || sessions.length === 0) {

            return res.json(error("All fields are required"))
        }

        for (let session of sessions) {

            if (!session.startTime || !session.endTime ||
                !session.sessionType || !session.topic ||
                !Array.isArray(session.staffIds) ||
                session.staffIds.length === 0) {

                return res.json(error("Invalid session details"))
            }
        }

        const start = new Date(startDate + 'T00:00:00Z')
        const end = new Date(endDate + 'T00:00:00Z')

        const days = (end - start) / (1000 * 60 * 60 * 24) + 1

        if (isNaN(days) || days < 1 || days > 7) {
            return res.json(error("Weekly plan must cover up to 7 consecutive days"))
        }

        const dates = generateDates(startDate, endDate, workingDays)

        if (dates.length === 0) {
            return res.json(error("No working days found"))
        }

        // Check teaching logs
        const [logs] = await connection.execute(
            `SELECT tl.log_id
            FROM teaching_logs tl
            JOIN schedules s ON tl.schedule_id = s.schedule_id
            WHERE s.weekly_schedule_id = ?`,
            [weeklyScheduleId]
        )

        if (logs.length > 0) {
            return res.json(error("Weekly schedule with teaching logs cannot be updated"))
        }

        await connection.beginTransaction()

        // Update weekly schedule
        const sql = `UPDATE weekly_schedules
        SET course_id=?, module_id=?, start_date=?, end_date=?,
        working_days=?, sessions=?
        WHERE weekly_schedule_id=?`

        await connection.execute(sql, [
            courseId,
            moduleId,
            startDate,
            endDate,
            JSON.stringify(workingDays),
            JSON.stringify(sessions),
            weeklyScheduleId
        ])

        // Delete old staff assignments
        const [oldSchedules] = await connection.execute(
            "SELECT schedule_id FROM schedules WHERE weekly_schedule_id = ?",
            [weeklyScheduleId]
        )

        for (let schedule of oldSchedules) {

            await connection.execute(
                "DELETE FROM schedule_staff WHERE schedule_id = ?",
                [schedule.schedule_id]
            )

        }

        // Delete old generated schedules
        await connection.execute(
            "DELETE FROM schedules WHERE weekly_schedule_id = ?",
            [weeklyScheduleId]
        )

        let sessionCount = 0
        let assignmentCount = 0

        // Generate updated daily schedules
        for (let date of dates) {

            for (let session of sessions) {

                const sql2 = `INSERT INTO schedules
                (course_id, module_id, schedule_date, start_time, end_time,
                session_type, topic, status, created_by, weekly_schedule_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?)`

                const [scheduleResult] = await connection.execute(sql2, [
                    courseId,
                    moduleId,
                    date,
                    session.startTime,
                    session.endTime,
                    session.sessionType,
                    session.topic,
                    req.user.id,
                    weeklyScheduleId
                ])

                sessionCount++

                for (let staffId of session.staffIds) {

                    await connection.execute(
                        `INSERT INTO schedule_staff (schedule_id, staff_id)
                        VALUES (?, ?)`,
                        [scheduleResult.insertId, staffId]
                    )

                    assignmentCount++
                }
            }
        }

        await connection.commit()

        res.json(success({
            message: "Weekly schedule updated successfully",
            generatedSessions: sessionCount,
            staffAssignments: assignmentCount
        }))

    }
    catch (err) {

        await connection.rollback()
        res.json(error(err.message))

    }
    finally {
        connection.release()
    }

})


// ==========================================
// DELETE - WEEKLY SCHEDULE
// Admin only
// URL: http://localhost:4444/weekly/1
// ==========================================

/*
JSON BODY: Not required

Method: DELETE

Example ID: 1
*/

router.delete("/:weeklyScheduleId", authenticate, authorize('Admin'), async (req, res) => {

    const weeklyScheduleId = req.params.weeklyScheduleId

    const connection = await db.getConnection()

    try {

        // Check weekly schedule exists
        const [check] = await connection.execute(
            "SELECT * FROM weekly_schedules WHERE weekly_schedule_id = ?",
            [weeklyScheduleId]
        )

        if (check.length === 0) {
            return res.json(error("Weekly schedule not found"))
        }

        // Check teaching logs
        const [logs] = await connection.execute(
            `SELECT tl.log_id
            FROM teaching_logs tl
            JOIN schedules s ON tl.schedule_id = s.schedule_id
            WHERE s.weekly_schedule_id = ?`,
            [weeklyScheduleId]
        )

        if (logs.length > 0) {
            return res.json(error("Weekly schedule with teaching logs cannot be deleted"))
        }

        await connection.beginTransaction()

        // Get generated schedules
        const [schedules] = await connection.execute(
            "SELECT schedule_id FROM schedules WHERE weekly_schedule_id = ?",
            [weeklyScheduleId]
        )

        // Delete staff assignments
        for (let schedule of schedules) {

            await connection.execute(
                "DELETE FROM schedule_staff WHERE schedule_id = ?",
                [schedule.schedule_id]
            )

        }

        // Delete generated daily schedules
        await connection.execute(
            "DELETE FROM schedules WHERE weekly_schedule_id = ?",
            [weeklyScheduleId]
        )

        // Delete weekly schedule
        await connection.execute(
            "DELETE FROM weekly_schedules WHERE weekly_schedule_id = ?",
            [weeklyScheduleId]
        )

        await connection.commit()

        res.json(success(
            "Weekly schedule and its generated daily sessions deleted successfully"
        ))

    }
    catch (err) {

        await connection.rollback()
        res.json(error(err.message))

    }
    finally {
        connection.release()
    }

})


module.exports = router