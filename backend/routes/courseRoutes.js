const express=require('express')
const db=require('../utils/dbConnection')
const dotenv=require('dotenv')
dotenv.config()

const {success,error}=require('../utils/util')
const router=express.Router()
//-----------------------------------------------------------------------
//-->for running :http://localhost:4444/course/
router.get('/',async(req,res)=>{
    try{
    const sql='select * from courses';
    const [rows]= await db.execute(sql);
    if(rows[0])
        res.json(success(rows))
    else
        res.json(error("Course data not found"))
   }
   catch(err)
   {
   res.json(error(err.message))
   }

})
//--------------------------------------------------------------------
//-->for running : http://localhost:4444/course/
/* data inserted into body->raw->JSON 
{
    "course_id": 101,
    "course_name": "MERN Stack Development",
    "description": "Full Stack Web Development Course",
    "start_date": "2026-12-31",
    "end_date": "2027-06-30",
    "total_planned_hours": 120,
    "status": "Ongoing"
}
*/
router.post('/',async(req,res)=>{
    const {course_id,course_name,description,start_date,end_date,total_planned_hours,status}=req.body;
    const sql="insert into courses(course_id,course_name,description,start_date,end_date,total_planned_hours,status) values(?,?,?,?,?,?,?)";
    const [result]=await db.execute(sql,[course_id,course_name,description,start_date,end_date,total_planned_hours,status])
    if(result.affectedRows===1)
        res.json(success("new course save successfully."))
    else 
        res.json(error("course not saved"))

})

//------------------------------------------------------------------------
//for running :http://localhost:4444/course/101
/*
{
    "course_name": "Advanced MERN Stack",
    "description": "Advanced Full Stack Development",
    "start_date": "2027-01-01",
    "end_date": "2027-07-30",
    "total_planned_hours": 150,
    "status": "Ongoing"
}*/
router.put("/:course_id",async(req,res)=>{
    const {course_id,course_name,description,start_date,end_date,total_planned_hours,status}=req.body;
    const sql="update courses set course_name=?,description=?,start_date=?,end_date=?,total_planned_hours=?,status=? where course_id=?"
    const [result]=await db.execute(sql,[course_name,description,start_date,end_date,total_planned_hours,status,req.params.course_id])
    if(result.affectedRows===1)
        res.json(success("course details updated successfully."))
    else 
        res.json(error("course not found"))
})

//------------------------------------------------------------------------------------------------
//update only course status : http://localhost:4444/course/101
/*{
    "status": "upcoming"
}
*/
router.patch("/:course_id", async (req, res) => {
    const { status } = req.body;

    const sql = "UPDATE courses SET status=? WHERE course_id=?";

    const [result] = await db.execute(sql, [
        status,
        req.params.course_id
    ]);

    if (result.affectedRows === 1)
        res.json(success("Course status updated successfully."));
    else
        res.json(error("Course not found"));
});

//-------------------------------------------------------------------------------
//http://localhost:4444/course/101
router.delete("/:course_id",async(req,res)=>{
    const sql="delete from courses where course_id=?";
    const [result]=await db.execute(sql,[req.params.course_id])
    if(result.affectedRows===1)
        res.json(success("course deleted successfully."))
    else 
        res.json(error("course not found"))

})


module.exports=router;
