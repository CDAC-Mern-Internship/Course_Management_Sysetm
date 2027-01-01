
const express = require('express')
const router = express.Router()

const db = require('../utils/dbConnection')
const { success, error } = require('../utils/util')

const { authenticate, authorize } =
    require('../middleware/authMiddleware')

// Allowed status according to your MySQL ENUM
const allowedStatus = ["upcoming", "ongoing", "completed"]


// 1. ADD MODULE - ADMIN ONLY
// METHOD: POST
// URL: http://localhost:4444/module/add
// BODY:
// {
//     "courseId": 5,
//     "moduleName": "Introduction to Dart",
//     "description": "Dart programming fundamentals",
//     "plannedHours": 20,
//     "status": "upcoming"
// }

router.post('/add', authenticate, authorize('Admin'), async (req, res) => {
    try {
        const {
            courseId,
            moduleName,
            description,
            plannedHours,
            status
        } = req.body

        if (!courseId || !moduleName || plannedHours === undefined)
            return res.status(400).json(error("Required fields are missing"))

        if (!Number.isFinite(Number(plannedHours)) || Number(plannedHours) <= 0)
            return res.status(400).json(error("Invalid planned hours"))

        if (status && !allowedStatus.includes(status))
            return res.status(400).json(error("Invalid status"))

        const sql = `
            INSERT INTO modules
            (course_id, module_name, description, planned_hours, status)
            VALUES (?, ?, ?, ?, ?)
        `

        const [result] = await db.execute(sql, [
            courseId,
            moduleName,
            description || null,
            plannedHours,
            status || "upcoming"
        ])

        res.json(success({
            message: "Module created successfully",
            moduleId: result.insertId
        }))
    }
    catch (err) {
        res.status(500).json(error(err.message))
    }
})


// 2. GET ALL MODULES - ADMIN AND STAFF
// METHOD: GET
// URL: http://localhost:4444/module/all

router.get('/all', authenticate, authorize('Admin', 'Staff'), async (req, res) => {
    try {
        const sql = "SELECT * FROM modules"

        const [result] = await db.execute(sql)

        if (result.length === 0)
            return res.status(404).json(error("No modules found"))

        res.json(success(result))
    }
    catch (err) {
        res.status(500).json(error(err.message))
    }
})


// 3. GET MODULES BY COURSE ID - ADMIN AND STAFF
// METHOD: GET
// URL: http://localhost:4444/module/course/5

router.get('/course/:courseId', authenticate, authorize('Admin', 'Staff'), async (req, res) => {
    try {
        const sql = "SELECT * FROM modules WHERE course_id = ?"

        const [result] = await db.execute(sql, [req.params.courseId])

        if (result.length === 0)
            return res.status(404).json(error("No modules found for this course"))

        res.json(success(result))
    }
    catch (err) {
        res.status(500).json(error(err.message))
    }
})


// 4. GET MODULE BY ID - ADMIN AND STAFF
// METHOD: GET
// URL: http://localhost:4444/module/6

router.get('/:moduleId', authenticate, authorize('Admin', 'Staff'), async (req, res) => {
    try {
        const sql = "SELECT * FROM modules WHERE module_id = ?"

        const [result] = await db.execute(sql, [req.params.moduleId])

        if (result.length === 0)
            return res.status(404).json(error("Module not found"))

        res.json(success(result[0]))
    }
    catch (err) {
        res.status(500).json(error(err.message))
    }
})


// 5. UPDATE MODULE - ADMIN ONLY
// METHOD: PUT
// URL: http://localhost:4444/module/6
// BODY:
// {
//     "moduleName": "Dart Programming Advanced",
//     "description": "Advanced Dart concepts and asynchronous programming",
//     "plannedHours": 25,
//     "status": "ongoing"
// }

router.put('/:moduleId', authenticate, authorize('Admin'), async (req, res) => {
    try {
        const {
            moduleName,
            description,
            plannedHours,
            status
        } = req.body

        if (!moduleName || plannedHours === undefined || !status)
            return res.status(400).json(error("All required fields are missing"))

        if (!Number.isFinite(Number(plannedHours)) || Number(plannedHours) <= 0)
            return res.status(400).json(error("Invalid planned hours"))

        if (!allowedStatus.includes(status))
            return res.status(400).json(error("Invalid status"))

        const sql = `
            UPDATE modules SET
            module_name = ?,
            description = ?,
            planned_hours = ?,
            status = ?
            WHERE module_id = ?
        `

        const [result] = await db.execute(sql, [
            moduleName,
            description || null,
            plannedHours,
            status,
            req.params.moduleId
        ])

        if (result.affectedRows === 0)
            return res.status(404).json(error("Module not found"))

        res.json(success("Module updated successfully"))
    }
    catch (err) {
        res.status(500).json(error(err.message))
    }
})


// 6. DELETE MODULE - ADMIN ONLY
// METHOD: DELETE
// URL: http://localhost:4444/module/6

router.delete('/:moduleId', authenticate, authorize('Admin'), async (req, res) => {
    try {
        const sql = "DELETE FROM modules WHERE module_id = ?"

        const [result] = await db.execute(sql, [req.params.moduleId])

        if (result.affectedRows === 0)
            return res.status(404).json(error("Module not found"))

        res.json(success("Module deleted successfully"))
    }
    catch (err) {
        res.status(500).json(error(err.message))
    }
})


module.exports = router
