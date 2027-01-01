const express = require('express')
const { success, error } = require('../utils/util')
const db = require('../utils/dbConnection')
const { authenticate, authorize } = require('../middleware/authMiddleware')

const router = express.Router()
//-------------------------------------------------------------------------------------
//http://localhost:4444/dashboard/staff
// STAFF DASHBOARD - Staff only
router.get("/staff", authenticate, authorize('Staff'), async (req, res) => {

    try {

        const sql = `SELECT

            (SELECT COUNT(*) FROM schedule_staff
            WHERE staff_id = ?) AS total_schedules,

            (SELECT COUNT(*) FROM schedule_staff ss
            JOIN schedules s ON ss.schedule_id = s.schedule_id
            WHERE ss.staff_id = ? AND s.status = 'scheduled'
            AND s.schedule_date >= CURDATE()) AS upcoming_schedules,

            (SELECT COUNT(*) FROM schedule_staff ss
            JOIN schedules s ON ss.schedule_id = s.schedule_id
            WHERE ss.staff_id = ? AND s.status = 'completed') AS completed_schedules,

            (SELECT COUNT(*) FROM schedule_staff ss
            JOIN schedules s ON ss.schedule_id = s.schedule_id
            WHERE ss.staff_id = ? AND s.status = 'missed') AS missed_schedules,

            (SELECT COUNT(*) FROM teaching_logs
            WHERE staff_id = ? AND status = 'pending') AS pending_logs,

            (SELECT COUNT(*) FROM teaching_logs
            WHERE staff_id = ? AND status = 'approved') AS approved_logs,

            (SELECT COUNT(*) FROM teaching_logs
            WHERE staff_id = ? AND status = 'rejected') AS rejected_logs,

            (SELECT COALESCE(SUM(hours_completed), 0) FROM teaching_logs
            WHERE staff_id = ? AND status = 'approved') AS approved_hours`

        const [result] = await db.execute(sql, [
            req.user.id,
            req.user.id,
            req.user.id,
            req.user.id,
            req.user.id,
            req.user.id,
            req.user.id,
            req.user.id
        ])

        res.json(success(result[0]))

    }
    catch (err) {
        res.json(error(err.message))
    }

})


module.exports = router
