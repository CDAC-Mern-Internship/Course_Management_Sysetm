const express = require('express')
const dotenv = require('dotenv').config()
const app = express()
app.use(express.json())

// Import routers
const staffRoutes = require('./routes/staffRoutes')  
const authRoutes = require('./routes/authRoutes')
const courseRoutes=require('./routes/courseRoutes') 
const moduleRoutes=require('./routes/moduleRoutes') 
const teachingRoutes=require('./routes/teaching_logRoutes')
const scheduleRoutes=require('./routes/scheduleRoutes')
const weeklyRoutes=require('./routes/weekly_scheduleRoutes')
const adminRoutes=require('./routes/admindashboardRoutes')
const staffDashboardRoutes = require('./routes/staffDashboardRoutes')

//used routers
app.use("/staff", staffRoutes)
app.use("/auth", authRoutes)
app.use("/course",courseRoutes)
app.use("/module",moduleRoutes)
app.use("/teaching",teachingRoutes)
app.use("/schedule",scheduleRoutes)
app.use("/weekly",weeklyRoutes)
app.use("/dashboard",adminRoutes)
app.use('/dashboard', staffDashboardRoutes)


//start and listen server
app.listen(process.env.PORT, (err) => {

    console.log(`Server started at port ${process.env.PORT}`)

})