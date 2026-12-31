
const express=require('express')
const db=require('../utils/dbConnection')
const dotenv=require('dotenv')
dotenv.config()

const {success,error}=require('../utils/util')

const router=express.Router()

//----------------------------------------------------------------------------------------------------------
// GET all teaching logs
// testing URL ----> http://localhost:4444/teaching
router.get('/',async(req,res)=>{
    try{
        const sql='select * from teaching_logs';
        const [rows]=await db.execute(sql);

        if(rows[0])
            res.json(success(rows))
        else
            res.json(error("Teaching log data not found"))
    }
    catch(err)
    {
        res.json(error(err.message))
    }
})

//-------------------------------------------------------------------------------------------------------------
// POST new teaching log
/* http://localhost:4444/teaching
{
    "schedule_id": 4,
    "staff_id": 2,
    "topics_covered": "Introduction to Java",
    "actual_start_time": "10:00:00",
    "actual_end_time": "12:00:00",
    "hours_completed": 2,
    "remarks": "Completed successfully",
    "status": "pending"
}
*/
router.post('/',async(req,res)=>{
    try{
        const {
            schedule_id,
            staff_id,
            topics_covered,
            actual_start_time,
            actual_end_time,
            hours_completed,
            remarks,
            status,
            reviewed_by,
            rejection_reason,
            reviewed_at
        }=req.body;

        const sql="INSERT INTO teaching_logs(schedule_id,staff_id,topics_covered,actual_start_time,actual_end_time,hours_completed,remarks,status,reviewed_by,rejection_reason,reviewed_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)";

        const [result]=await db.execute(sql,[
            schedule_id,
            staff_id,
            topics_covered,
            actual_start_time,
            actual_end_time,
            hours_completed,
            remarks,
            status || 'pending',
            reviewed_by ?? null,
            rejection_reason ?? null,
            reviewed_at ?? null
        ])

        if(result.affectedRows===1)
            res.json(success("New teaching log saved successfully."))
        else
            res.json(error("Teaching log not saved"))
    }
    catch(err)
    {
        res.json(error(err.message))
    }
})


//-------------------------------------------------------------------------------------------------------------
// PUT update complete teaching log
// -->http://localhost:4444/teaching/1
/*  {
    "schedule_id": 1,
    "staff_id": 2,
    "topics_covered": "Advanced Java Programming",
    "actual_start_time": "10:00:00",
    "actual_end_time": "13:00:00",
    "hours_completed": 3,
    "remarks": "Updated teaching details",
    "status": "pending",
    "reviewed_by": null,
    "rejection_reason": null,
    "reviewed_at": null
}
*/
router.put("/:log_id",async(req,res)=>{
    try{
        const {
            schedule_id,
            staff_id,
            topics_covered,
            actual_start_time,
            actual_end_time,
            hours_completed,
            remarks,
            status,
            reviewed_by,
            rejection_reason,
            reviewed_at
        }=req.body;

        const sql="UPDATE teaching_logs SET schedule_id=?,staff_id=?,topics_covered=?,actual_start_time=?,actual_end_time=?,hours_completed=?,remarks=?,status=?,reviewed_by=?,rejection_reason=?,reviewed_at=? WHERE log_id=?";

        const [result]=await db.execute(sql,[
            schedule_id,
            staff_id,
            topics_covered,
            actual_start_time,
            actual_end_time,
            hours_completed,
            remarks,
            status,
            reviewed_by ?? null,
            rejection_reason ?? null,
            reviewed_at ?? null,
            req.params.log_id
        ])

        if(result.affectedRows===1)
            res.json(success("Teaching log details updated successfully."))
        else
            res.json(error("Teaching log not found"))
    }
    catch(err)
    {
        res.json(error(err.message))
    }
})


//-----------------------------------------------------------------------------------------------------------------------
// PATCH update teaching log status
//--->http://localhost:4444/teaching/1
/* {
    "status":"pending"
}*/
router.patch("/:log_id",async(req,res)=>{
    try{
        const {status}=req.body;

        const sql="UPDATE teaching_logs SET status=? WHERE log_id=?";

        const [result]=await db.execute(sql,[
            status,
            req.params.log_id
        ])

        if(result.affectedRows===1)
            res.json(success("Teaching log status updated successfully."))
        else
            res.json(error("Teaching log not found"))
    }
    catch(err)
    {
        res.json(error(err.message))
    }
})

//-------------------------------------------------------------------------------------------------------------------------
// DELETE teaching log
//---->http://localhost:4444/teaching/1
router.delete("/:log_id",async(req,res)=>{
    try{
        const sql="DELETE FROM teaching_logs WHERE log_id=?";

        const [result]=await db.execute(sql,[req.params.log_id])

        if(result.affectedRows===1)
            res.json(success("Teaching log deleted successfully."))
        else
            res.json(error("Teaching log not found"))
    }
    catch(err)
    {
        res.json(error(err.message))
    }
})


// Export teaching log routes
module.exports=router;
