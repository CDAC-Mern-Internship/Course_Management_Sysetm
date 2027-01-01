
const express = require('express')
const { success, error } = require('../utils/util')
const db = require('../utils/dbConnection')
const { authenticate, authorize } = require('../middleware/authMiddleware')

const router = express.Router()


// Generate working dates
const generateDates = (startDate, endDate, workingDays) => {

    const dates = []

    const dayNames = [
        'sunday', 'monday', 'tuesday', 'wednesday',
        'thursday', 'friday', 'saturday'
    ]

    let currentDate = new Date(startDate + 'T00:00:00Z')
    const lastDate = new Date(endDate + 'T00:00:00Z')

    while (currentDate <= lastDate) {

        const day = dayNames[currentDate.getUTCDay()]

        if (workingDays.includes(day))
            dates.push(currentDate.toISOString().split('T')[0])

        currentDate.setUTCDate(currentDate.getUTCDate() + 1)
    }

    return dates
}


//http://localhost:4444/schedule/weekly/add
// ADD WEEKLY SCHEDULE - Admin only
router.post("/weekly/add", authenticate, authorize('Admin'), async (req, res) => {

    const {
        courseId,
        moduleId,
        startDate,
        endDate,
        workingDays,
        sessions
    } = req.body

    const start = new Date(startDate + 'T00:00:00Z')
    const end = new Date(endDate + 'T00:00:00Z')

    const days = (end - start) / (1000 * 60 * 60 * 24) + 1

    if (days < 1 || days > 7) {
        res.json(error("Weekly plan must cover up to 7 consecutive days"))
        return
    }

    const dates = generateDates(startDate, endDate, workingDays)

    if (dates.length === 0) {
        res.json(error("No working days found"))
        return
    }

    const connection = await db.getConnection()

    try {

        await connection.beginTransaction()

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


//http://localhost:4444/schedule/weekly/all
// GET ALL WEEKLY SCHEDULES - Admin only
router.get("/weekly/all", authenticate, authorize('Admin'), async (req, res) => {

    const sql = `SELECT * FROM weekly_schedules`

    const [rows] = await db.execute(sql)

    res.json(success(rows))

})


//http://localhost:4444/schedule/weekly/1
// GET WEEKLY SCHEDULE BY ID - Admin only
router.get("/weekly/:weeklyScheduleId", authenticate, authorize('Admin'), async (req, res) => {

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

    if (rows.length > 0)
        res.json(success(rows))
    else
        res.json(error("Weekly schedule not found"))

})


//http://localhost:4444/schedule/weekly/1
// UPDATE WEEKLY SCHEDULE - Admin only
router.put("/weekly/:weeklyScheduleId", authenticate, authorize('Admin'), async (req, res) => {

    const {
        courseId,
        moduleId,
        startDate,
        endDate,
        workingDays,
        sessions
    } = req.body

    const weeklyScheduleId = req.params.weeklyScheduleId

    const start = new Date(startDate + 'T00:00:00Z')
    const end = new Date(endDate + 'T00:00:00Z')

    const days = (end - start) / (1000 * 60 * 60 * 24) + 1

    if (days < 1 || days > 7) {
        res.json(error("Weekly plan must cover up to 7 consecutive days"))
        return
    }

    const dates = generateDates(startDate, endDate, workingDays)

    if (dates.length === 0) {
        res.json(error("No working days found"))
        return
    }

    const connection = await db.getConnection()

    try {

        const [check] = await connection.execute(
            "SELECT * FROM weekly_schedules WHERE weekly_schedule_id = ?",
            [weeklyScheduleId]
        )

        if (check.length === 0) {
            res.json(error("Weekly schedule not found"))
            return
        }

        const [logs] = await connection.execute(
            `SELECT tl.log_id
            FROM teaching_logs tl
            JOIN schedules s ON tl.schedule_id = s.schedule_id
            WHERE s.weekly_schedule_id = ?`,
            [weeklyScheduleId]
        )

        if (logs.length > 0) {
            res.json(error("Weekly schedule with teaching logs cannot be updated"))
            return
        }

        await connection.beginTransaction()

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

        await connection.execute(
            "DELETE FROM schedules WHERE weekly_schedule_id = ?",
            [weeklyScheduleId]
        )

        let sessionCount = 0
        let assignmentCount = 0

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
            message: "Weekly schedule updated and daily sessions regenerated successfully",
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


//http://localhost:4444/schedule/weekly/1
// DELETE WEEKLY SCHEDULE - Admin only
router.delete("/weekly/:weeklyScheduleId", authenticate, authorize('Admin'), async (req, res) => {

    const weeklyScheduleId = req.params.weeklyScheduleId

    const connection = await db.getConnection()

    try {

        const [check] = await connection.execute(
            "SELECT * FROM weekly_schedules WHERE weekly_schedule_id = ?",
            [weeklyScheduleId]
        )

        if (check.length === 0) {
            res.json(error("Weekly schedule not found"))
            return
        }

        const [logs] = await connection.execute(
            `SELECT tl.log_id
            FROM teaching_logs tl
            JOIN schedules s ON tl.schedule_id = s.schedule_id
            WHERE s.weekly_schedule_id = ?`,
            [weeklyScheduleId]
        )

        if (logs.length > 0) {
            res.json(error("Weekly schedule with teaching logs cannot be deleted"))
            return
        }

        await connection.beginTransaction()

        const [schedules] = await connection.execute(
            "SELECT schedule_id FROM schedules WHERE weekly_schedule_id = ?",
            [weeklyScheduleId]
        )

        for (let schedule of schedules) {

            await connection.execute(
                "DELETE FROM schedule_staff WHERE schedule_id = ?",
                [schedule.schedule_id]
            )

        }

        await connection.execute(
            "DELETE FROM schedules WHERE weekly_schedule_id = ?",
            [weeklyScheduleId]
        )

        await connection.execute(
            "DELETE FROM weekly_schedules WHERE weekly_schedule_id = ?",
            [weeklyScheduleId]
        )

        await connection.commit()

        res.json(success("Weekly schedule and its generated daily sessions deleted successfully"))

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
