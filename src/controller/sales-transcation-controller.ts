import { Hono } from "hono";

import { HonoEnv } from "../types/types";

import {authMiddleWare} from '../middleware/authentication-middleware'
import { createSales, createSalesValidator, MONTH_VALIDATOR, WEEK_VALIDATOR, YEAR_VALIDATOR, agentSalesPerWeekValidator, CREATE_SALES_SCHEMA, PAGE_VALIDATION } from "../validator/salesTransaction.validator";
import { createNewSalesTransactions, getSalesTransaction, getSalesTransactionsPerWeekly, getAgentsSalesPerformance, getAgentsSalesPerformanceByDate,getAgentsSalesPerformanceByWeekly } from "../service/salesTransactions.service";
import { zValidator } from "@hono/zod-validator";
import z, { success } from "zod";


export const salesTransactionController = new Hono<HonoEnv>()

salesTransactionController.use(authMiddleWare)

salesTransactionController.post('/sales',createSalesValidator,async(c)=>{
// salesTransactionController.post('/sales',async(c)=>{
    // The middleware of zod will check first if the body validator passed or not 
    const body = await c.req.json()

    const dbResult = await createNewSalesTransactions(body)
    return c.json({
        result: dbResult
    },201)
})

// This endpoint being sorted by transaction_date descending
// This for Pagination
salesTransactionController.get('/sales',async(c)=>{
    // console.log('Getting Sales')
    // 1. Change c.req.queries() to c.req.query()
    // const { page, month } = c.req.query()
    const page = c.req.query('page')
    const month = c.req.query('month')
    const year = c.req.query('year')

    // Now page and month are single strings (or undefined)
    const pageParam: number = parseInt(page ? page : "1", 10)

    // If page query received as nAn
    if(Number.isNaN(pageParam)){
        console.log('Page query is received as not a number')
        const pageValidate = PAGE_VALIDATION.safeParse(pageParam)
        return c.json({
            error: pageValidate.error!.issues.map((issue)=>issue.message)
        },400)
    }

    // Month only accepted 01 - 12. Value under 10, need to add 0
    // Check month value 
    if(month){
    const monthValidate = MONTH_VALIDATOR.safeParse(month)
        if(monthValidate.success===false){
            console.log("Month is not valid")
            return c.json({
                error: monthValidate.error.issues.map((issue)=>issue.message)
            },400)
        }
    }

    // Filter based on year
    if(year){
        const validateYear = YEAR_VALIDATOR.safeParse(year)
        if(!validateYear.success){
            return c.json({
                error: validateYear.error.issues.map((issue)=>issue.message)
            },400)
        }
    }

    // New Feature sort by highest gross
    

    if(!month){
        const result = await getSalesTransaction(pageParam)
        return c.json({
            result
        },200)
    }


    // Filters by Years, And Month. So every week 


    // If months exist, 
    const result = await getSalesTransaction(pageParam,month)
    return c.json({
        result
    },200)
})


// Accumulation Per Week For Each Agent
salesTransactionController.get('/sales/salesPerWeek',agentSalesPerWeekValidator,async(c)=>{
    const {year,month,week} = c.req.query()
    const result = await getSalesTransactionsPerWeekly(year,month,parseInt(week))

    // If result empty
    // Unsure if the HTTP response should be 404 or 200. For now is 200
    // 204 Response Success but no response
    if(result.length === 0){
        return c.json({
            status: 'Success',
            result:[]
        },200)
    }

    return c.json({
        status: "Success",
        result: result  
    },200)
})

// Ranks 
salesTransactionController.get('/sales/agents-performance',async(c)=>{
    const result = await getAgentsSalesPerformance()

    // Drizzle return truthy. An empty array is truthy
    // if(result.length === 0){
    //     return c.json({
    //         status: 'Success',
    //         result: "No result found"
    //     },200)    
    // }

    return c.json({
        status: "Success",
        message: result ? null : "Unable to found data",
        result: result  
    },200)
})


// Filter by Date Range
salesTransactionController.get('/sales/agents-sales-performance',zValidator('query',z.object({
            agent_name: z.string('Agent name is require').optional(),
            // using ISO date format only
            start_date: z.iso.date('Invalid Date. Date Supported YYYY-MM-DD'),
            end_date: z.iso.date('Invalid Date. Date Supported YYYY-MM-DD')
        }), 
        // First params is the zod saf parse 
        // second param is the hono context
        (result,context)=>{
            if(!result.success){
                return context.json({
                error: result.error.issues.map((error)=>
                    // When using arrow functions with curly braces, you need an explicit return statement.
                    error.message
                ),
            },400)
            }
        }
    ), async(c)=>{
        const {agent_name,start_date,end_date} = c.req.query()

        const result = await getAgentsSalesPerformanceByDate(agent_name,start_date,end_date)

        // 204 no body
        if(result.length === 0){
            return c.json({
                success: true,
                message: 'No Record Found',
                result
            },404)
        }

        return c.json({
            message: 'Found',
            success: true,
            result,
        },200)
})

// Filter by agent name and per week
salesTransactionController.get('/sales/agents-weekly',zValidator('query',z.object({
    // Re-use the existing zod validator
    month: MONTH_VALIDATOR,
    year: YEAR_VALIDATOR,
    week: WEEK_VALIDATOR,
    agent_name: z.string('Name cannot be empty').min(2,'Name Minimum length of 2')
    // The name receive cannot be spaces, adding + when sening from the FE is better
}),(result,context)=>{
    if(!result.success){
        console.log('Failed to validate')
        return context.json({
            success: false,
            error: result.error.issues.map((error)=>{
                return error.message
            })
        },400)
    }
}),async(c)=>{
    const {month, year, week, agent_name} = c.req.query()

    const result = await getAgentsSalesPerformanceByWeekly(agent_name,year,month,week)
    console.log(result)

    // If not found, it return as empty array
    // if(result.length === 0){
    //     return c.json({
    //         success: false,
    //         message: 'Not Found',
    //         result
    //     },200)
    // }

    return c.json({
        success: true,
        message: result.length === 0 ? 'No data for the selected period' : undefined,
        total: result.length,
        result
    },200)
})
