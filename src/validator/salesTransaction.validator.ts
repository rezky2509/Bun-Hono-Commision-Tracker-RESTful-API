import {zValidator} from '@hono/zod-validator'
import {z} from 'zod'


// https://zod.dev/api?id=iso-dates#iso-dates
// The support date format "YYYY/MM/DD"

export const CREATE_SALES_SCHEMA = z.object({
    student_name: z.string().min(5,"5 Character minimum for student name"),
    agent_name: z.string().min(2,"5 Character minimum for agent name"),
    agent_code:  z.string().min(1,"1 Character minimum for agent code"),
    // Need to update to support format DD/MM/YYYY
    transaction_date: z.iso.date('Please enter valid date.'),
    target_account: z.string(),
    gross_payment: z.number('Please enter number only')
})


// Not using object because we only need as one string to receive 
export const MONTH_VALIDATOR = z.string('Month is require in numeric').regex(/^(0[1-9]|1[0-2])$/, "Invalid month format 01-12")
export const YEAR_VALIDATOR = z.string('Year is require in numeric').regex(/^\d{4}$/,'Invalid Year.')
export const WEEK_VALIDATOR = z.string('Week is require in numeric').regex(/^[1-4]$/,'Only week 1 until 4')
export const PAGE_VALIDATION = z.number('Page number is number only')


// Infer as zod validator
// Still Return Null
export const createSalesValidator = zValidator("json",CREATE_SALES_SCHEMA,
    (result,context)=>{
        console.log(`Content Type ${context.header('content-type')}`)
        console.log(result.success)
        // console.log(context)
        // console.log(result)
        // if the parsing failed
        if(!result.success){
            // console.log('The error')
            // Bug on the Error Collector sending as Null 
            console.log(result.error.issues)
            return context.json({
                error: result.error.issues.map((error)=>
                    // When using arrow functions with curly braces, you need an explicit return statement.
                    error.message
                ),
            },400)
        }
    }
)

// Maybe make it optional
export const agentSalesPerWeekValidator = zValidator('query',z.object({
    week: WEEK_VALIDATOR,
    month: MONTH_VALIDATOR,
    year: YEAR_VALIDATOR,
    }),
    // If not pass
    (result, context)=>{
        // If parsing success failed 
        if(!result.success){
            console.log('The error')
            // Bug on the Error Collector sending as Null 
            // console.log(result.error.issues)
            return context.json({
                error: result.error.issues.map((error)=>
                    // When using arrow functions with curly braces, you need an explicit return statement.
                    error.message
                ),
            },400)
        }
    }
)

export type createSales = z.infer<typeof CREATE_SALES_SCHEMA>


