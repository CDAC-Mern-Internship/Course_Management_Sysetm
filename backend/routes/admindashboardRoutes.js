//Endpoint:
//GET http://localhost:4444/dashboard/admin

const express = require('express')
const { success, error } = require('../utils/util')
const db = require('../utils/dbConnection')
const { authenticate, authorize } = require('../middleware/authMiddleware')
const router = express.Router()

//----------------------------------------------------------------------------------------------------------------
//http://localhost:4444/dashboard/admin
// ADMIN DASHBOARD-----> create token for admin ----> place in bearer token in postman--->get all data from below query
router.get("/admin", authenticate, authorize('Admin'), async (req, res) => {

    try {

        const sql = `SELECT
            (SELECT COUNT(*) FROM users WHERE role = 'Staff' AND status = 'active') AS active_staff,

            (SELECT COUNT(*) FROM courses) AS total_courses,

            (SELECT COUNT(*) FROM courses WHERE status = 'ongoing') AS ongoing_courses,

            (SELECT COUNT(*) FROM courses WHERE status = 'upcoming') AS upcoming_courses,

            (SELECT COUNT(*) FROM schedules) AS total_schedules,

            (SELECT COUNT(*) FROM schedules WHERE status = 'completed') AS completed_schedules,

            (SELECT COUNT(*) FROM teaching_logs WHERE status = 'pending') AS pending_logs,

            (SELECT COUNT(*) FROM teaching_logs WHERE status = 'approved') AS approved_logs,

            (SELECT COUNT(*) FROM teaching_logs WHERE status = 'rejected') AS rejected_logs,

            (SELECT COALESCE(SUM(hours_completed), 0) FROM teaching_logs WHERE status = 'approved') AS approved_hours`

        const [result] = await db.execute(sql)

        res.json(success(result[0]))

    }
    catch (err) {
        res.json(error(err.message))
    }

})


module.exports = router