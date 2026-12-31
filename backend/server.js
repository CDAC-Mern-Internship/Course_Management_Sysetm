const express = require('express')
const dotenv = require('dotenv').config()
const app = express()
app.use(express.json())

// Import routers
const staffRoutes = require('./routes/staffRoutes')
const authRoutes = require('./routes/authRoutes')
const courseRoutes=require('./routes/courseRoutes')

//used routers
app.use("/staff", staffRoutes)
app.use("/auth", authRoutes)
app.use("/course",courseRoutes)



//start and listen server
app.listen(process.env.PORT, (err) => {

    console.log(`Server started at port ${process.env.PORT}`)

})