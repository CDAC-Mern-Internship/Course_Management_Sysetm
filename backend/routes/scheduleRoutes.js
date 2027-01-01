
const express = require('express')
const { success, error } = require('../utils/util')
const db = require('../utils/dbConnection')
const { authenticate, authorize } = require('../middleware/authMiddleware')

const router = express.Router()


//http://localhost:4444/schedule/add
// ADD DAILY SCHEDULE - Admin only
/*
{
    "courseId": 1,
    "moduleId": 1,
    "staffIds": [1, 2],
    "scheduleDate": "2027-01-06",
    "startTime": "10:00:00",
    "endTime": "12:00:00",
    "sessionType": "theory",
    "topic": "React Hooks Introduction",
    "status": "scheduled"
}
*/
router.post("/add", authenticate, authorize('Admin'), async (req, res) => {

    try {
        const {
            courseId,
            moduleId,
            staffIds,
            scheduleDate,
            startTime,
            endTime,
            sessionType,
            topic,
            status
        } = req.body

        const sql = `INSERT INTO schedules
        (course_id, module_id, schedule_date, start_time, end_time, session_type, topic, status, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`

        const [result] = await db.execute(sql, [
            courseId,
            moduleId,
            scheduleDate,
            startTime,
            endTime,
            sessionType,
            topic,
            status,
            req.user.id
        ])

        for (let staffId of staffIds) {
            const sql2 = `INSERT INTO schedule_staff (schedule_id, staff_id)
            VALUES (?, ?)`

            await db.execute(sql2, [result.insertId, staffId])
        }

        res.json(success("Daily schedule created successfully"))

    }
    catch (err) {
        res.json(error(err.message))
    }

})



//http://localhost:4444/schedule/all
// GET ALL DAILY SCHEDULES - Admin only
router.get("/all", authenticate, authorize('Admin'), async (req, res) => {

    try {
        const sql = `SELECT s.*, c.course_name, m.module_name,
        GROUP_CONCAT(u.name) AS staff_names
        FROM schedules s
        JOIN courses c ON s.course_id = c.course_id
        JOIN modules m ON s.module_id = m.module_id
        LEFT JOIN schedule_staff ss ON s.schedule_id = ss.schedule_id
        LEFT JOIN users u ON ss.staff_id = u.user_id
        GROUP BY s.schedule_id`

        const [rows] = await db.execute(sql)

        res.json(success(rows))

    }
    catch (err) {
        res.json(error(err.message))
    }

})


//http://localhost:4444/schedule/my
// GET MY SCHEDULES - Staff only
router.get("/my", authenticate, authorize('Staff'), async (req, res) => {

    try {
        const sql = `SELECT s.*, c.course_name, m.module_name
        FROM schedules s
        JOIN courses c ON s.course_id = c.course_id
        JOIN modules m ON s.module_id = m.module_id
        JOIN schedule_staff ss ON s.schedule_id = ss.schedule_id
        WHERE ss.staff_id = ?`

        const [rows] = await db.execute(sql, [req.user.id])

        if (rows.length > 0)
            res.json(success(rows))
        else
            res.json(error("Schedule data not found"))

    }
    catch (err) {
        res.json(error(err.message))
    }

})


//http://localhost:4444/schedule/1
// GET SCHEDULE BY ID - Admin and assigned Staff only
router.get("/:scheduleId", authenticate, authorize('Admin', 'Staff'), async (req, res) => {

    try {
        let sql = `SELECT s.*, c.course_name, m.module_name,
        GROUP_CONCAT(u.name) AS staff_names
        FROM schedules s
        JOIN courses c ON s.course_id = c.course_id
        JOIN modules m ON s.module_id = m.module_id
        LEFT JOIN schedule_staff ss ON s.schedule_id = ss.schedule_id
        LEFT JOIN users u ON ss.staff_id = u.user_id
        WHERE s.schedule_id = ?`

        if (req.user.role === 'Staff') {
            sql += ` AND EXISTS (
                SELECT 1 FROM schedule_staff
                WHERE schedule_id = s.schedule_id AND staff_id = ?
            )`
        }

        sql += ` GROUP BY s.schedule_id`

        let params = [req.params.scheduleId]

        if (req.user.role === 'Staff')
            params.push(req.user.id)

        const [rows] = await db.execute(sql, params)

        if (rows.length > 0)
            res.json(success(rows[0]))
        else
            res.json(error("Schedule not found"))

    }
    catch (err) {
        res.json(error(err.message))
    }

})


//http://localhost:4444/schedule/1
// UPDATE DAILY SCHEDULE - Admin only
/*
{
    "courseId": 1,
    "moduleId": 1,
    "staffIds": [2, 3],
    "scheduleDate": "2027-01-06",
    "startTime": "10:00:00",
    "endTime": "12:00:00",
    "sessionType": "theory",
    "topic": "Advanced React Hooks",
    "status": "scheduled"
}
*/ 

router.put("/:scheduleId", authenticate, authorize('Admin'), async (req, res) => {

    try {
        const {
            courseId,
            moduleId,
            staffIds,
            scheduleDate,
            startTime,
            endTime,
            sessionType,
            topic,
            status
        } = req.body

        const checkSql = `SELECT * FROM teaching_logs WHERE schedule_id = ?`
        const [logs] = await db.execute(checkSql, [req.params.scheduleId])

        if (logs.length > 0) {
            res.json(error("Schedule with teaching logs cannot be updated"))
            return
        }

        const sql = `UPDATE schedules
        SET course_id=?, module_id=?, schedule_date=?,
        start_time=?, end_time=?, session_type=?, topic=?, status=?
        WHERE schedule_id=?`

        const [result] = await db.execute(sql, [
            courseId,
            moduleId,
            scheduleDate,
            startTime,
            endTime,
            sessionType,
            topic,
            status,
            req.params.scheduleId
        ])

        if (result.affectedRows === 0) {
            res.json(error("Schedule not found"))
            return
        }

        await db.execute(
            "DELETE FROM schedule_staff WHERE schedule_id=?",
            [req.params.scheduleId]
        )

        for (let staffId of staffIds) {
            await db.execute(
                "INSERT INTO schedule_staff (schedule_id, staff_id) VALUES (?, ?)",
                [req.params.scheduleId, staffId]
            )
        }

        res.json(success("Daily schedule updated successfully"))

    }
    catch (err) {
        res.json(error(err.message))
    }

})



//http://localhost:4444/schedule/1
// DELETE DAILY SCHEDULE - Admin only
router.delete("/:scheduleId", authenticate, authorize('Admin'), async (req, res) => {

    try {
        const checkSql = `SELECT * FROM teaching_logs WHERE schedule_id = ?`
        const [logs] = await db.execute(checkSql, [req.params.scheduleId])

        if (logs.length > 0) {
            res.json(error("Schedule with teaching logs cannot be deleted"))
            return
        }

        const checkSchedule = "SELECT * FROM schedules WHERE schedule_id = ?"
        const [rows] = await db.execute(checkSchedule, [req.params.scheduleId])

        if (rows.length === 0) {
            res.json(error("Schedule not found"))
            return
        }

        await db.execute(
            "DELETE FROM schedule_staff WHERE schedule_id = ?",
            [req.params.scheduleId]
        )

        const sql = "DELETE FROM schedules WHERE schedule_id = ?"
        const [result] = await db.execute(sql, [req.params.scheduleId])

        if (result.affectedRows === 1)
            res.json(success("Daily schedule deleted successfully"))
        else
            res.json(error("Schedule not found"))

    }
    catch (err) {
        res.json(error(err.message))
    }

})


module.exports = router
