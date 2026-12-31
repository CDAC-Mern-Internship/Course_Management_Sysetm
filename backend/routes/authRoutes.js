
const express = require('express')
const {success, error} = require('../utils/util')
const db = require('../utils/dbConnection')
const jwt = require('jsonwebtoken')
const {authenticate} = require('../middleware/authMiddleware')

const router = express.Router()

router.post('/login', async (req, res) => {

    const {email, password} = req.body

    const sql = "SELECT * FROM users WHERE email=?"
    const [row] = await db.execute(sql, [email])

    if (row.length == 0) {
        res.json(error("Invalid email or password"))
        return
    }

    const user = row[0]

    if (user.password === password) {

        if (user.status !== 'active') {
            res.json(error("Your account is inactive"))
            return
        }

        const token = jwt.sign({
            id: user.user_id,
            name: user.name,
            email: user.email,
            role: user.role
        }, process.env.JWT_SECRET)

        res.json(success({
            token,
            id: user.user_id,
            name: user.name,
            email: user.email,
            role: user.role
        }))

    }
    else {
        res.json(error("Invalid email or password"))
    }

})


router.get("/test", authenticate, async(req, res) => {

    const sql = "SELECT user_id, name, email, phone, designation, role, status FROM users WHERE user_id = ?"

    const [rows] = await db.execute(sql, [req.user.id])

    if (rows.length == 0) {
        res.json(error("User not found"))
        return
    }

    res.json(success(rows[0]))

})

module.exports = router
