// Better Auth Schema
import { eq, lt } from 'drizzle-orm'
import { session } from '../models/auth-schema'

// DB connection 
import { db } from '../database/connection_sqlite'


// The strategy. 
// If the session is below the current date (during Daily Check up),(CRON JOB Scheduler)
// Delete the session history 
// Using cron job. 
// You can use cloudflare worker or
// SQLITE convert date to unix timestamp. 


export const sessionRemover = async() =>{
    // Return as unix timestamp
    const now:number = Date.now()

    // return "Session Remover Runnning"
    try {
        const result = await db
            .delete(session)
            // Still error here 
            .where(lt(session.expiresAt, now))
            .execute()
        console.log(`Expired sessions removed: ${result.rowsAffected ?? 0}`)
        return result
    } catch (error) {
        console.error(`Unable to remove expired session ${new Date(now)}`)
        return null
    }
}



