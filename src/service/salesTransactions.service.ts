// Connection DB 
import {db} from '../database/connection_sqlite'

// Hono HTTP Execption 
import { HTTPException } from 'hono/http-exception'

// Schema
import { NewSalesTransaction, SalesPerWeekResponse } from '../types/types'

// Table Model 
import { agentsTable, salesTransactions } from '../models/financial-management-schema'

// Student Service 
import { checkCurrentStudent, createStudent } from './student.service'
import { fetchAgentByName } from './agent.service'
import { createSales } from '../validator/salesTransaction.validator'

// Emit Event Handler 
import { emitInsert } from "../event";


// Drizzle eq
import { and, asc, between, desc, eq, like, sql, sum } from 'drizzle-orm'
import { th } from 'zod/v4/locales'

export const createNewSalesTransactions = async(body:createSales):Promise<boolean> => {
    // Validation had been checked at Hono Middleware

    // Map the student to match with the NewSalesTransaction 
    let data: NewSalesTransaction = { 
        id: crypto.randomUUID(),       
        agent_id: "",
        student_id: "",
        transaction_date: new Date(body.transaction_date),
        target_account: body.target_account,
        gross_amount: body.gross_payment,
        created_at: new Date(new Date())
    }

    const agents = await fetchAgentByName(body.agent_name, body.agent_code)
    // If agent code is not found
    if (agents!.length === 0) {
        throw new HTTPException(400,{
            res: Response.json(
                { error: "Agent code provided is invalid" },
                { status: 400 }
            ),
        })
    }
    data.agent_id = agents![0].id

    // Checked if student exist 
    // Fetch user id if student exist 
    const studentExistance = await checkCurrentStudent(body.student_name)
    console.log(`Date Transaction is ${body.transaction_date}`)
    if(!studentExistance){
        // Reegister student if not exist
        // Fetch it's id
        // Params is student names
        const getId = await createStudent(body.student_name)
        data.student_id = getId
    }else {
        data.student_id = studentExistance.id
    }

    // Because it will return as an array
    // This error 
    console.log('The converted data')
    console.log(data)

    // Map to contain the student id 
    const result = (await db.insert(salesTransactions).values(data).execute()).rowsAffected

    if(!result){
        // Should return HTTP Return Exception
        console.error(result)
        throw new HTTPException(500,{
            cause: "Unable to save the transaction. Please Try Again Later"
        })
        // Log the database error 
        // return false
    }else{
        // Emit 
        return true
    }

}

export const getSalesTransaction = async(page:number, month?:string, year?:string) => {
    // Limit per page only 10 data
    const pageSize:number = 10

    // The data store as UNIX TimeStamp

    // In-progress
    const conditions = []
    if(month){
        conditions.push(
            // 'unixepoch' tells SQLite the column holds numeric seconds.
            // SQLite strftime returns values like '01' to '12' as text strings
            // THERE IS A SECURITY ISSUE WHERE SQL INJECTION CAN HAPPEN
            // SINCE USING RAW SQL (only allow two string)
            sql`strftime('%m', ${salesTransactions.transaction_date}, 'unixepoch') = ${month}`
            // like(salesTransactions.transaction_date, monthQuery)
            // like(salesTransactions.transaction_date,unixFormatMonth)
        )
    }

    if(year){
        conditions.push(
            sql`strftime('%Y', ${salesTransactions.transaction_date}, 'unixepoch') = ${year}`
        )
    }

    const result = await db.select({
        transcation_id: salesTransactions.id,
        agent_code: agentsTable.agent_code,
        agent_name: agentsTable.full_name,
        transaction_amount: salesTransactions.gross_amount,
        target_account: salesTransactions.target_account,
        transaction_date: salesTransactions.transaction_date,
        team: agentsTable.team_type
    }).from(salesTransactions)
    .innerJoin(agentsTable,eq(agentsTable.id,salesTransactions.agent_id))
    // If month exist or not null
    // push the object as spread operator
    // The spread operator (...) unpacks or "pours out" the contents of your array directly into the function arguments:
    .where(and(...conditions))
    // add feature whether should be asc or desc. 
    .orderBy(desc(salesTransactions.transaction_date))    
    .limit(pageSize).offset((page-1)*pageSize)

    // counting based on month
    const totalRow = await db.$count(salesTransactions,
        // The spread operator (...) unpacks or "pours out" the contents of your array directly into the function arguments:
        and(...conditions)
    )

    return {
        data: result,
        page,
        pageSize,
        totalPage: Math.ceil(totalRow/pageSize),
        totalData: totalRow
    }
}

export const getSalesTransactionsPerWeekly= async(year:string,month:string,week:number)=>{
    // console.log(`Searching for ${year}-${month}`)
    // console.log(`On week ${week}`)

    const concateYearMonth = `${year}-${month}`
    console.log('Called')
        console.log(concateYearMonth)


    // sum is drizzle orm query
    // This is top performer... not by week
    const result = await db.select({
        agent_code: agentsTable.agent_code,
        agent_name: agentsTable.full_name,
        transaction_date: salesTransactions.transaction_date,
        // total_sales: sum(salesTransactions.gross_amount),
        total_sales: salesTransactions.gross_amount,
    })
    .from(salesTransactions)
    .innerJoin(agentsTable,
        eq(agentsTable.id,salesTransactions.agent_id)
    )
    // This part logic is not correct
    .where(
        // and(
        //             ${agentsTable.team_type} = 'AGENT'
        //     eq(agentsTable.team_type,'AGENT'),
        //     and(sql`strftime('%Y-%m',datetime(${salesTransactions.transaction_date},'unixepoch')) = ${concateYearMonth}`,
        //         sql`((strftime('%d',datetime(${salesTransactions.transaction_date},'unixepoch')-1)/7)+1)=${week}`)
        // )
        // RAW SQL 
        sql ` 
            strftime('%Y-%m',datetime(${salesTransactions.transaction_date},'unixepoch')) = ${concateYearMonth}
            AND
            ((strftime('%d',datetime(${salesTransactions.transaction_date},'unixepoch'))-1)/7)+1=${week}
        `
    )
    // .groupBy(agentsTable.id)
    // .orderBy(desc(salesTransactions.transaction_date))
    .execute()

    console.log(result)

    // Step 1: Get the day of month
    // strftime('%d', date)  → Returns 1-31

    // Step 2: Subtract 1
    // (day - 1)  → Makes it 0-indexed (0-30)

    // Step 3: Divide by 7
    // (day - 1) / 7  → How many complete weeks (integer division)

    // Step 4: Add 1
    // ((day - 1) / 7) + 1  → Convert to week number (1-5)

    return result
}

// No Query require
export const getAgentsSalesPerformance = async() => {
     const result = await db.select({
        agent_code: agentsTable.agent_code,
        agent_name: agentsTable.full_name,
        total_sales: sum(salesTransactions.gross_amount)
    }) 
    .from(salesTransactions)
    .innerJoin(agentsTable,
        eq(agentsTable.id,salesTransactions.agent_id)
    )
    .where(            
        eq(agentsTable.team_type,'AGENT')
    )
    .groupBy(agentsTable.id)
    .orderBy(desc(salesTransactions.gross_amount))
    return result
}

// On Agents Tab
export const getAgentsSalesPerformanceByDate = async(agent_name:string | undefined, start_date:string, end_date:string) => {
    const conditions = []
    if(agent_name){
        conditions.push(
            // sql`${agentsTable.full_name} LIKE ${agent_name}%`
            like(agentsTable.full_name,`%${agent_name}%`)
        )
    }

    console.log(agent_name)
    console.log(start_date)
    console.log(end_date)


    // The RAW QUERY 
    //     SELECT
    // agents.full_name,
    // strftime('%Y-%m-%d',datetime(sales_transactions.transaction_date,'unixepoch')) AS 'Transaction Date'
    // FROM
    // sales_transactions
    // INNER JOIN agents ON agents.id = sales_transactions.agent_id
    // WHERE 
    // sales_transactions.transaction_date
    // BETWEEN
    // unixepoch('2025-01-01')
    // AND
    // unixepoch('2025-01-30')
    const result = await db.select({
        agent_code: agentsTable.agent_code,
        // Conditional Object Spread 
        ...(conditions && {
            agent_name: agentsTable.full_name
        }),
        gross_amount: salesTransactions.gross_amount,
        transaction_date: salesTransactions.transaction_date
    }).from(salesTransactions)
    .innerJoin(agentsTable,
        and(agentsTable.id,salesTransactions.agent_id)
    ).where(
        (conditions ?
            and(
                between(
                    salesTransactions.transaction_date,
                    sql`unixepoch(${start_date})`,
                    sql`unixepoch(${end_date})`
                ),
               ...(conditions)
            )
        : 
        between(
                    salesTransactions.transaction_date,
                    sql`unixepoch(${start_date})`, 
                    sql`unixepoch(${end_date})`
                )
    )
    )
    .orderBy(asc(salesTransactions.transaction_date))
    .execute()

    console.log(result)

    return result 


}

// On Agents View
export const getAgentsSalesPerformanceByWeekly = async(agent_name:string, year:string, month:string, week:string)=>{
    const concateYearMonth = `${year}-${month}`

    console.log(`The concate year and month ${concateYearMonth}`)
    console.log(`The week is ${week}`)

    const result = await db.select({
        agent_code: agentsTable.agent_code,
        agent_name: agentsTable.full_name,
        transaction_date: salesTransactions.transaction_date,
        gross_amount: salesTransactions.gross_amount
    })
    .from(salesTransactions)
    .innerJoin(agentsTable,
        eq(agentsTable.id,salesTransactions.agent_id)
    )
    // This part logic is not correct
    .where(
        sql `
            ${agentsTable.team_type} = 'AGENT'
            AND 
            strftime('%Y-%m',datetime(${salesTransactions.transaction_date},'unixepoch')) = ${concateYearMonth}
            AND
            ((CAST(strftime('%d', datetime(${salesTransactions.transaction_date}, 'unixepoch')) AS INTEGER) - 1) / 7) + 1 = ${week}
            AND 
            ${agentsTable.full_name} LIKE '${agent_name}%'
        `
    )
    .groupBy(agentsTable.id)
    .orderBy(desc(salesTransactions.transaction_date)).execute()
    console.log(`The raw sql result`)
    console.log(result)


    return result
}