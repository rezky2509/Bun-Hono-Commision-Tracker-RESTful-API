import { Hono } from 'hono'
// import { poolConnection } from './database/connection'
// import { auth } from './utils/auth_postgresql'
import { auth } from './utils/auth'

import {Scalar} from '@scalar/hono-api-reference'

import {cors} from 'hono/cors'
import { salesTransactionController } from './controller/sales-transcation-controller'
import { studentsController } from './controller/students-controller'
import { agentController } from './controller/agent-controller'
import { sessionRemover } from './service/sessionService'

import {streamSSE} from 'hono/streaming'
import { onInsert } from './event'


const app = new Hono()

// Serve OpenAPI spec
// Read the file as JSON first
app.get('/openapi.json', async (c) => {
  const spec = await Bun.file('./docs/financial-management.json').text()
  return c.json(JSON.parse(spec))
})

// Then read as openapi standard
app.get('/apiSpecs',Scalar({
    url:'/openapi.json',
    theme: 'purple',
    pageTitle: 'Financial Management API Documentation'
}))


// The database connection will run once this endpoint is called
// You need to register the endpoint AFTER the .on and use .route
app.
    on(["POST", "GET"], "/api/auth/*", async(c) => 
        auth.handler(c.req.raw)
    )
    // If the user is verified and authorized, user will able to go to this route
    // You can chain the route definition
    .route('/api/v1/',agentController)
    .route('/api/v1/',salesTransactionController)
    .route('/api/v1/',studentsController)
    // No need
    // .get('/',async(c)=>{
    //     return c.text('Hai from hono')
    // })


// Cors Protection
// Protect all endpoint
// Let better auth using CORS

// app.use('/api/auth/*',
app.use('/api/*',
    cors({
        // Need to signup first
        credentials: true,
        // This CORS only handle for HOno. Not better auth
        origin:'http://localhost:3000',
        allowHeaders: ["Content-Type", "Authorization","user-agent",'Set-Cookie','Access-Control-Allow-Origin'],
        allowMethods: ["POST","GET","PATCH","UPDATE","OPTIONS"],
        exposeHeaders: ["Content-Type", "Set-Cookie", 'Access-Control-Allow-Origin', 'Date', 'ETag'], // Crucial for reading error responses
        maxAge: 600,

    })
)


// SSE Event 
app.get('/events/sales',async(c)=>{
    // return c.json({
    //     "status":false,
    //     "message":"Not Found Data"
    // })
    // Subscribing to current event 

    console.log(`SSE IS CALLED`)
    return streamSSE(c, async(stream)=>{
        let id=0

        // Subscribe to the database insertion 
        // So onInsert does two things: it subscribes the handler, and it returns a 
        // function that undoes that subscription. 
        // Storing that returned function in unsubscribe lets you call it later:

        // This SALES is register what kind of event that it currently need to listen
        // for examps sales is the topics
        const unsubscribe = onInsert('sales', async (row)=>{
            // The first argument is the name of the event to listen for. onInsert('sales', ...) tells 
            // the bus: “call this handler whenever something is emitted under the name sales.”
            // The name is just a string key, and it has to match exactly what emitInsert uses.
            //  Your earlier code emits with "sales_transactions":
            // THis will return to the client
            await stream.writeSSE({
                event: "sales.created",
                id: String(++id),
                data: JSON.stringify(row)
            })
        })
        // One SSE endpoint can send many events over the same connection, one after another. 
        // The connection stays open, and each writeSSE call adds another event to the stream.
        // so you can add like this to register new topics 
        // You can also use one endpoint for several topics. The handler would register a listener 
        // for each topic name and write each event with its own event label. Most apps keep one endpoint per topic, 
        // though, since it’s easier to reason about and a client only opens the stream it needs.
        //         const unsubscribe = onInsert('updated_rank', async (row)=>{



        // clean up when client disconnect 
        // When the client disconnects, onAbort runs, which calls unsubscribe(). 
        // That removes the listener, so the bus doesn’t keep sending events to a stream nobody is reading.
        stream.onAbort(()=> unsubscribe())

        // Prevent connection dont go idle. 
        while(true){
            await stream.writeSSE({event: "ping", data:""})
            await stream.sleep(15_000)
        }
    })
})

// CRON Jobs Implementation here ?
// The symbols to run asynchronous process 
// https://bun.com/docs/runtime/cron#cron-expression-syntax
// // Bun.cron('0 0 * * *',async ()=>{
// This below run every One minute
// Bun.cron('*/1 * * * *',async ()=>{
Bun.cron('@daily', async () => {
    // run the script of sessionService
    console.log('Cron job Running')
    await sessionRemover()
})

// Run the session remover if the server corrupted once restart
await sessionRemover()
// Bun.cron({
//     name: 'Daily Session Remover',
//     cron:"@daily",
//     timezone:"Malaysia/Kuala_Lumpur",
//     async run(){
//         await sessionRemover()
//     },
// })

export default {
  port: 3060,
  fetch: app.fetch,
  request: app.request,
  idleTimeout: 255
}