
const express = require('express')
const db = require('../utils/dbConnection')
const { success, error } = require('../utils/util')

const { authenticate, authorize } =
    require('../middleware/authMiddleware')

const router = express.Router()

// 1. ADD COURSE - ADMIN ONLY
// POST http://localhost:4444/course/add

router.post('/add', authenticate, authorize('Admin'), async (req, res) => {

    try {
        const {
            courseName,
            description,
            startDate,
            endDate,
            totalPlannedHours,
            status
        } = req.body

        const sql = `INSERT INTO courses
        (course_name, description, start_date, end_date,
        total_planned_hours, status)
        VALUES (?, ?, ?, ?, ?, ?)`

        const [result] = await db.execute(sql, [
            courseName,
            description,
            startDate,
            endDate,
            totalPlannedHours,
            status
        ])

        res.json(success({
            message: "Course created successfully",
            courseId: result.insertId
        }))
    }
    catch (err) {
        res.json(error(err.message))
    }
})


// 2. GET ALL COURSES - ADMIN AND STAFF
// GET http://localhost:4444/course/all

router.get('/all', authenticate, authorize('Admin', 'Staff'), async (req, res) => {

    try {
        const sql = "SELECT * FROM courses"

        const [rows] = await db.execute(sql)

        if (rows.length > 0)
            res.json(success(rows))
        else
            res.json(error("Course data not found"))
    }
    catch (err) {
        res.json(error(err.message))
    }
})


// 3. GET COURSE BY ID - ADMIN AND STAFF
// GET http://localhost:4444/course/101

router.get('/:courseId', authenticate, authorize('Admin', 'Staff'), async (req, res) => {

    try {
        const sql = "SELECT * FROM courses WHERE course_id = ?"

        const [rows] = await db.execute(sql, [req.params.courseId])

        if (rows.length > 0)
            res.json(success(rows[0]))
        else
            res.json(error("Course not found"))
    }
    catch (err) {
        res.json(error(err.message))
    }
})


// 4. UPDATE COURSE - ADMIN ONLY
// PUT http://localhost:4444/course/101

router.put('/:courseId', authenticate, authorize('Admin'), async (req, res) => {

    try {
        const {
            courseName,
            description,
            startDate,
            endDate,
            totalPlannedHours,
            status
        } = req.body

        const sql = `UPDATE courses SET
        course_name = ?,
        description = ?,
        start_date = ?,
        end_date = ?,
        total_planned_hours = ?,
        status = ?
        WHERE course_id = ?`

        const [result] = await db.execute(sql, [
            courseName,
            description,
            startDate,
            endDate,
            totalPlannedHours,
            status,
            req.params.courseId
        ])

        if (result.affectedRows === 1)
            res.json(success("Course updated successfully"))
        else
            res.json(error("Course not found"))
    }
    catch (err) {
        res.json(error(err.message))
    }
})


// 5. DELETE COURSE - ADMIN ONLY
// DELETE http://localhost:4444/course/101




router.delete('/:courseId', authenticate, authorize('Admin'), async (req, res) => {

    const connection = await db.getConnection()

    try {
        const courseId = req.params.courseId

        await connection.beginTransaction()

        // Step 1: Check course exists
        const [courses] = await connection.execute(
            "SELECT course_id FROM courses WHERE course_id = ?",
            [courseId]
        )

        if (courses.length === 0) {
            await connection.rollback()
            return res.status(404).json(error("Course not found"))
        }

        // Step 2: Delete teaching logs
        await connection.execute(
            `DELETE FROM teaching_logs
             WHERE schedule_id IN (
                 SELECT schedule_id FROM schedules
                 WHERE course_id = ?
             )`,
            [courseId]
        )

        // Step 3: Delete staff assignments
        await connection.execute(
            `DELETE FROM schedule_staff
             WHERE schedule_id IN (
                 SELECT schedule_id FROM schedules
                 WHERE course_id = ?
             )`,
            [courseId]
        )

        // Step 4: Delete schedules
        await connection.execute(
            "DELETE FROM schedules WHERE course_id = ?",
            [courseId]
        )

        // Step 5: Delete modules
        await connection.execute(
            "DELETE FROM modules WHERE course_id = ?",
            [courseId]
        )

        // Step 6: Delete course
        await connection.execute(
            "DELETE FROM courses WHERE course_id = ?",
            [courseId]
        )

        // Step 7: Commit transaction
        await connection.commit()

        res.json(success(
            "Course and all associated records deleted successfully"
        ))

    }
    catch (err) {

        console.log("DELETE COURSE ERROR:", err)

        await connection.rollback()

        res.status(500).json(error(err.message))
    }
    finally {
        connection.release()
    }
})



module.exports = router
