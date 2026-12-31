
const express = require('express')
const router = express.Router()
const db = require('../utils/dbConnection')

const allowedStatus = ["Pending", "Ongoing", "Completed"]


// 1. GET ALL MODULES
//--------------------------------------------------------------------------------------------------
//http://localhost:4444/modules
router.get('/', async (req, res) => {
    try {
        const sql = "SELECT * FROM modules"
        const [result] = await db.execute(sql)

        res.json({
            status: "success",
            data: result
        })
    }
    catch (err) {
        res.json({
            status: "error",
            message: err.message
        })
    }
})


// 2. GET MODULE BY ID
//-------------------------------------------------------------------------------------------------------------------------
//http://localhost:4444/modules/1
router.get('/:id', async (req, res) => {
    try {
        const sql = "SELECT * FROM modules WHERE module_id = ?"
        const [result] = await db.execute(sql, [req.params.id])

        if (result.length === 0)
            return res.json({ status: "error", message: "Module not found" })

        res.json({ status: "success", data: result[0] })
    }
    catch (err) {
        res.json({ status: "error", message: err.message })
    }
})


// 3. INSERT MODULE
//----------------------------------------------------------------------------------------------------------------------------
/* http://localhost:5000/modules
    {
    "course_id": 1,
    "module_name": "React JS",
    "description": "Introduction to React",
    "planned_hours": 30,
    "status": "Pending"
}
*/
router.post('/', async (req, res) => {
    try {
        const { course_id, module_name, description, planned_hours, status } = req.body

        if (!course_id || !module_name || planned_hours === undefined)
            return res.json({ status: "error", message: "Required fields are missing" })

        if (Number(planned_hours) < 0 || !Number.isFinite(Number(planned_hours)))
            return res.json({ status: "error", message: "Invalid planned hours" })

        if (status && !allowedStatus.includes(status))
            return res.json({ status: "error", message: "Invalid status" })

        const sql = `INSERT INTO modules
        (course_id, module_name, description, planned_hours, status)
        VALUES (?, ?, ?, ?, ?)`

        const [result] = await db.execute(sql, [
            course_id, module_name, description || null,
            planned_hours, status || "Pending"
        ])

        res.json({
            status: "success",
            message: "Module inserted successfully",
            module_id: result.insertId
        })
    }
    catch (err) {
        res.json({ status: "error", message: err.message })
    }
})

//-----------------------------------------------------------------------------------------------------------------
// 4. UPDATE COMPLETE MODULE
/*http://localhost:4444/modules/1
{
    "course_id": 1,
    "module_name": "Advanced React",
    "description": "Advanced React Concepts",
    "planned_hours": 40,
    "status": "Ongoing"
}
*/
router.put('/:id', async (req, res) => {
    try {
        const { course_id, module_name, description, planned_hours, status } = req.body

        if (!course_id || !module_name || planned_hours === undefined || !status)
            return res.json({ status: "error", message: "All fields are required" })

        if (!Number.isFinite(Number(planned_hours)) || Number(planned_hours) < 0)
            return res.json({ status: "error", message: "Invalid planned hours" })

        if (!allowedStatus.includes(status))
            return res.json({ status: "error", message: "Invalid status" })

        const sql = `UPDATE modules SET
        course_id=?, module_name=?, description=?,
        planned_hours=?, status=?
        WHERE module_id=?`

        const [result] = await db.execute(sql, [
            course_id, module_name, description || null,
            planned_hours, status, req.params.id
        ])

        if (result.affectedRows === 0)
            return res.json({ status: "error", message: "Module not found" })

        res.json({ status: "success", message: "Module updated successfully" })
    }
    catch (err) {
        res.json({ status: "error", message: err.message })
    }
})


//--------------------------------------------------------------------------------------------
// 5. PATCH MODULE STATUS
/*http://localhost:4444/modules/1
{
    "status": "Completed"
}
*/
router.patch('/:id', async (req, res) => {
    try {
        const { status } = req.body

        if (!allowedStatus.includes(status))
            return res.json({ status: "error", message: "Invalid status" })

        const sql = "UPDATE modules SET status=? WHERE module_id=?"
        const [result] = await db.execute(sql, [status, req.params.id])

        if (result.affectedRows === 0)
            return res.json({ status: "error", message: "Module not found" })

        res.json({ status: "success", message: "Module status updated successfully" })
    }
    catch (err) {
        res.json({ status: "error", message: err.message })
    }
})


//--------------------------------------------------------------------------------
//6. DELETE MODULE
//http://localhost:4444/modules/1
router.delete('/:id', async (req, res) => {
    try {
        const sql = "DELETE FROM modules WHERE module_id=?"
        const [result] = await db.execute(sql, [req.params.id])

        if (result.affectedRows === 0)
            return res.json({ status: "error", message: "Module not found" })

        res.json({ status: "success", message: "Module deleted successfully" })
    }
    catch (err) {
        res.json({ status: "error", message: err.message })
    }
})

//--------------------------------------export all routes---------------------------------------------
module.exports = router
