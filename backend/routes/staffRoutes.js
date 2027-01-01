
const express = require('express')
const { success, error } = require('../utils/util')
const db = require('../utils/dbConnection')
const { authenticate, authorize } = require('../middleware/authMiddleware')

const router = express.Router()

//http://localhost:4444/staff/add
// ADD STAFF - Admin only
router.post("/add", authenticate, authorize('Admin'), async (req, res) => {

    const sql = `INSERT INTO users
    (name, email, password, phone, designation, role, status)
    VALUES (?, ?, ?, ?, ?, 'Staff', 'active')`

    const { name, email, password, phone, designation } = req.body

    const [result] = await db.execute(sql, [
        name, email, password, phone, designation
    ])

    if (result.affectedRows === 1)
        res.json(success({
            user_id: result.insertId,
            name, email, phone, designation,
            role: 'Staff',
            status: 'active'
        }))
    else
        res.json(error("Staff Not Saved"))

})

//http://localhost:4444/staff/all
// GET ALL STAFF - Admin only
router.get("/all", authenticate, authorize('Admin'), async (req, res) => {

    const sql = `SELECT user_id, name, email, phone, designation, role, status
    FROM users WHERE role = 'Staff'`

    const [rows] = await db.execute(sql)

    res.json(success(rows))

})

//http://localhost:4444/staff/13
// GET STAFF BY ID - Admin only
router.get("/:user_id", authenticate, authorize('Admin'), async (req, res) => {

    const sql = `SELECT user_id, name, email, phone, designation, role, status
    FROM users WHERE user_id = ? AND role = 'Staff'`

    const [rows] = await db.execute(sql, [req.params.user_id])

    if (rows.length > 0)
        res.json(success(rows[0]))
    else
        res.json(error("Staff not found"))

})

//http://localhost:4444/staff/update/13
// UPDATE STAFF - Admin only
router.put("/update/:user_id", authenticate, authorize('Admin'), async (req, res) => {

    const { name, email, phone, designation } = req.body

    const sql = `UPDATE users
    SET name=?, email=?, phone=?, designation=?
    WHERE user_id=? AND role='Staff'`

    const [result] = await db.execute(sql, [
        name, email, phone, designation, req.params.user_id
    ])

    if (result.affectedRows === 1)
        res.json(success("Staff updated successfully"))
    else
        res.json(error("Staff not found"))

})

//http://localhost:4444/staff/deactivate/13
// DEACTIVATE STAFF - Admin only
router.delete("/deactivate/:user_id", authenticate, authorize('Admin'), async (req, res) => {

    const sql = `UPDATE users
    SET status='inactive'
    WHERE user_id=? AND role='Staff'`

    const [result] = await db.execute(sql, [req.params.user_id])

    if (result.affectedRows === 1)
        res.json(success("Staff deactivated successfully"))
    else
        res.json(error("Staff not found"))

})

http://localhost:4444/staff/activate/13
// ACTIVATE STAFF - Admin only
router.put("/activate/:user_id", authenticate, authorize('Admin'), async (req, res) => {

    const sql = `UPDATE users
    SET status='active'
    WHERE user_id=? AND role='Staff'`

    const [result] = await db.execute(sql, [req.params.user_id])

    if (result.affectedRows === 1)
        res.json(success("Staff reactivated successfully"))
    else
        res.json(error("Staff not found"))

})

module.exports = router
