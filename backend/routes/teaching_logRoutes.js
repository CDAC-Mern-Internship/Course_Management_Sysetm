
const express = require('express')
const db = require('../utils/dbConnection')

const { success, error } = require('../utils/util')
const { authenticate, authorize } = require('../middleware/authMiddleware')

const router = express.Router()

// Get logged-in user's ID from JWT payload
const getUserId = (req) => {
    return req.user.user_id ?? req.user.id ?? req.user.staff_id
}

const allowedStatus = ['pending', 'approved', 'rejected']


// 1. ADD TEACHING LOG - STAFF ONLY
// METHOD: POST
// URL: http://localhost:4444/teaching/add
// BODY:
// {
//     "scheduleId": 4,
//     "topicsCovered": "Introduction to Java",
//     "actualStartTime": "10:00:00",
//     "actualEndTime": "12:00:00",
//     "hoursCompleted": 2,
//     "remarks": "Completed successfully"
// }

router.post('/add', authenticate, authorize('Staff'), async (req, res) => {
    try {
        const staffId = getUserId(req)

        const {
            scheduleId,
            topicsCovered,
            actualStartTime,
            actualEndTime,
            hoursCompleted,
            remarks
        } = req.body

        if (!scheduleId || !topicsCovered || !actualStartTime ||
            !actualEndTime || hoursCompleted === undefined) {
            return res.status(400).json(error("Required fields are missing"))
        }

        if (!Number.isFinite(Number(hoursCompleted)) || Number(hoursCompleted) <= 0) {
            return res.status(400).json(error("Invalid hours completed"))
        }

        // Check whether this staff member is assigned to the session
        const [assignment] = await db.execute(
            `SELECT * FROM schedule_staff
             WHERE schedule_id = ? AND staff_id = ?`,
            [scheduleId, staffId]
        )

        if (assignment.length === 0) {
            return res.status(403).json(error("You are not assigned to this session"))
        }

        // Prevent duplicate teaching logs for the same session
        const [existing] = await db.execute(
            `SELECT log_id FROM teaching_logs
             WHERE schedule_id = ? AND staff_id = ?`,
            [scheduleId, staffId]
        )

        if (existing.length > 0) {
            return res.status(409).json(error("Teaching log already exists for this session"))
        }

        const sql = `
            INSERT INTO teaching_logs
            (schedule_id, staff_id, topics_covered, actual_start_time,
             actual_end_time, hours_completed, remarks, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
        `

        const [result] = await db.execute(sql, [
            scheduleId,
            staffId,
            topicsCovered,
            actualStartTime,
            actualEndTime,
            hoursCompleted,
            remarks || null
        ])

        res.status(201).json(success({
            message: "Teaching log submitted successfully with pending status",
            logId: result.insertId
        }))
    }
    catch (err) {
        res.status(500).json(error(err.message))
    }
})


// 2. GET MY TEACHING LOGS - STAFF ONLY
// METHOD: GET
// URL:http://localhost:4444/teaching/my

router.get('/my', authenticate, authorize('Staff'), async (req, res) => {
    try {
        const staffId = getUserId(req)

        const [rows] = await db.execute(
            `SELECT * FROM teaching_logs WHERE staff_id = ?`,
            [staffId]
        )

        if (rows.length === 0)
            return res.status(404).json(error("No teaching logs found"))

        res.json(success(rows))
    }
    catch (err) {
        res.status(500).json(error(err.message))
    }
})


// 3. GET ALL TEACHING LOGS - ADMIN ONLY
// METHOD: GET
// URL: http://localhost:4444/teaching/all

router.get('/all', authenticate, authorize('Admin'), async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT * FROM teaching_logs`
        )

        if (rows.length === 0)
            return res.status(404).json(error("No teaching logs found"))

        res.json(success(rows))
    }
    catch (err) {
        res.status(500).json(error(err.message))
    }
})


// 4. GET TEACHING LOG BY ID - ADMIN OR OWNER STAFF
// METHOD: GET
// URL: http://localhost:4444/teaching/1

router.get('/:logId', authenticate, authorize('Admin', 'Staff'), async (req, res) => {
    try {
        const { logId } = req.params

        const [rows] = await db.execute(
            `SELECT * FROM teaching_logs WHERE log_id = ?`,
            [logId]
        )

        if (rows.length === 0)
            return res.status(404).json(error("Teaching log not found"))

        // Staff can view only their own log
        if (req.user.role === 'Staff' &&
            rows[0].staff_id !== getUserId(req)) {
            return res.status(403).json(error("Access denied. You can view only your own logs"))
        }

        res.json(success(rows[0]))
    }
    catch (err) {
        res.status(500).json(error(err.message))
    }
})


// 5. UPDATE TEACHING LOG - OWNER STAFF ONLY
// Only pending or rejected logs can be edited
// METHOD: PUT
// URL: http://localhost:4444/teaching/1
// BODY:
// {
//     "topicsCovered": "React Components, Props, State and Hooks",
//     "actualStartTime": "10:00:00",
//     "actualEndTime": "12:30:00",
//     "hoursCompleted": 2.5,
//     "remarks": "Updated teaching details"
// }

router.put('/:logId', authenticate, authorize('Staff'), async (req, res) => {
    try {
        const staffId = getUserId(req)
        const { logId } = req.params

        const {
            topicsCovered,
            actualStartTime,
            actualEndTime,
            hoursCompleted,
            remarks
        } = req.body

        if (!topicsCovered || !actualStartTime ||
            !actualEndTime || hoursCompleted === undefined) {
            return res.status(400).json(error("Required fields are missing"))
        }

        if (!Number.isFinite(Number(hoursCompleted)) || Number(hoursCompleted) <= 0) {
            return res.status(400).json(error("Invalid hours completed"))
        }

        const [rows] = await db.execute(
            `SELECT * FROM teaching_logs WHERE log_id = ?`,
            [logId]
        )

        if (rows.length === 0)
            return res.status(404).json(error("Teaching log not found"))

        const log = rows[0]

        if (log.staff_id !== staffId)
            return res.status(403).json(error("You can update only your own logs"))

        if (!['pending', 'rejected'].includes(log.status))
            return res.status(403).json(error("Approved logs cannot be edited"))

        const sql = `
            UPDATE teaching_logs SET
            topics_covered = ?,
            actual_start_time = ?,
            actual_end_time = ?,
            hours_completed = ?,
            remarks = ?,
            status = 'pending',
            reviewed_by = NULL,
            rejection_reason = NULL,
            reviewed_at = NULL
            WHERE log_id = ?
        `

        await db.execute(sql, [
            topicsCovered,
            actualStartTime,
            actualEndTime,
            hoursCompleted,
            remarks || null,
            logId
        ])

        res.json(success("Teaching log updated successfully and set to pending"))
    }
    catch (err) {
        res.status(500).json(error(err.message))
    }
})


// 6. DELETE TEACHING LOG - OWNER STAFF ONLY
// Only pending or rejected logs can be deleted
// METHOD: DELETE
// URL: http://localhost:4444/teaching/1

router.delete('/:logId', authenticate, authorize('Staff'), async (req, res) => {
    try {
        const staffId = getUserId(req)
        const { logId } = req.params

        const [rows] = await db.execute(
            `SELECT * FROM teaching_logs WHERE log_id = ?`,
            [logId]
        )

        if (rows.length === 0)
            return res.status(404).json(error("Teaching log not found"))

        const log = rows[0]

        if (log.staff_id !== staffId)
            return res.status(403).json(error("You can delete only your own logs"))

        if (!['pending', 'rejected'].includes(log.status))
            return res.status(403).json(error("Approved logs cannot be deleted"))

        await db.execute(
            `DELETE FROM teaching_logs WHERE log_id = ?`,
            [logId]
        )

        res.json(success("Teaching log deleted successfully"))
    }
    catch (err) {
        res.status(500).json(error(err.message))
    }
})


// 7. REVIEW TEACHING LOG - ADMIN ONLY
// METHOD: PUT
// URL: http://localhost:4444/logs/1/review
//
// APPROVE BODY:
// {
//     "status": "approved"
// }
//
// REJECT BODY:
// {
//     "status": "rejected",
//     "rejectionReason": "Please provide more details"
// }

router.put('/:logId/review', authenticate, authorize('Admin'), async (req, res) => {
    try {
        const { logId } = req.params
        const { status, rejectionReason } = req.body

        if (!['approved', 'rejected'].includes(status))
            return res.status(400).json(error("Status must be approved or rejected"))

        if (status === 'rejected' && !rejectionReason)
            return res.status(400).json(error("Rejection reason is required"))

        const [rows] = await db.execute(
            `SELECT * FROM teaching_logs WHERE log_id = ?`,
            [logId]
        )

        if (rows.length === 0)
            return res.status(404).json(error("Teaching log not found"))

        const log = rows[0]

        if (log.status !== 'pending')
            return res.status(400).json(error("Only pending logs can be reviewed"))

        const adminId = getUserId(req)

        await db.execute(
            `UPDATE teaching_logs
             SET status = ?,
                 reviewed_by = ?,
                 rejection_reason = ?,
                 reviewed_at = NOW()
             WHERE log_id = ?`,
            [
                status,
                adminId,
                status === 'rejected' ? rejectionReason : null,
                logId
            ]
        )

        // If approved, check whether all assigned staff logs are approved
        if (status === 'approved') {
            const [remaining] = await db.execute(
                `SELECT ss.staff_id
                 FROM schedule_staff ss
                 LEFT JOIN teaching_logs tl
                 ON ss.schedule_id = tl.schedule_id
                 AND ss.staff_id = tl.staff_id
                 WHERE ss.schedule_id = ?
                 AND (tl.log_id IS NULL OR tl.status != 'approved')`,
                [log.schedule_id]
            )

            // Complete schedule only when every assigned staff member is approved
            if (remaining.length === 0) {
                await db.execute(
                    `UPDATE schedules SET status = 'completed'
                     WHERE schedule_id = ?`,
                    [log.schedule_id]
                )
            }
        }

        res.json(success(
            status === 'approved'
                ? "Teaching log approved successfully"
                : "Teaching log rejected successfully"
        ))
    }
    catch (err) {
        res.status(500).json(error(err.message))
    }
})


module.exports = router
