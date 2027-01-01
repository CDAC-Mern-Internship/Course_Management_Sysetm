
const jwt = require('jsonwebtoken')
const {success, error} = require('../utils/util')

const authenticate = (req, res, next) => {

    const token = req.headers.authorization?.split(" ")[1]

    if (!token) {
        res.json(error("Invalid token"))
        return
    }

    try {
        req.user = jwt.verify(token, process.env.JWT_SECRET)
        next()
    }
    catch (err) {
        res.json(error("Invalid token"))
    }

}

const authorize = (...roles) => {

    return (req, res, next) => {

        if (!roles.includes(req.user.role)) {
            res.json(error("Access denied"))
            return
        }

        next()
    }

}

module.exports = {authenticate, authorize}
