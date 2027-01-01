
const express = require('express')
const { success, error } = require('../utils/util')
const db = require('../utils/dbConnection')
const jwt = require('jsonwebtoken')

const router = express.Router()
//-----------------------------------------------------
// token creation=>http://localhost:4444/auth/login
//-------------------------------------------------------
router.post('/login', async (req, res) => {

    const { email, password } = req.body

    const sql = "SELECT * FROM users WHERE email = ?"
    const [rows] = await db.execute(sql, [email])

    if (rows.length === 0) {
        res.json(error("Invalid email or password"))
        return
    }

    const user = rows[0]

    if (user.password !== password) {
        res.json(error("Invalid email or password"))
        return
    }

    if (user.status !== 'active') {
        res.json(error("Your account is inactive"))
        return
    }

    // Generate JWT token
    const token = jwt.sign({
        id: user.user_id,
        name: user.name,
        email: user.email,
        role: user.role
    }, process.env.JWT_SECRET, { expiresIn: '1d' })

    res.json(success({
        message: "Login successful",
        token,
        id: user.user_id,
        name: user.name,
        email: user.email,
        role: user.role
    }))

})

module.exports = router
