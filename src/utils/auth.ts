import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "../database/connection_sqlite";
import {openAPI} from 'better-auth/plugins'

// Better auth Schema
import * as schema from '../models/auth-schema'

const IS_PRODUCTION: boolean = process.env.ENVIRONMENT === 'production'
// Or when using Bun 

let baseUrl:string = ''
let baseUrlFE:string = ''

// If running on production 
if(IS_PRODUCTION){
  // Set the base url to the domain
  baseUrl = ''
  baseUrlFE = ''
}else {
  // Set to local 
  baseUrl = 'http://localhost:3060'
  baseUrlFE = 'http://localhost:3000'
}

// Authentication Configuration For SQLite
export const auth = betterAuth({
  // For SQLITE only usecases
  // You need to defined the base url
    baseURL: baseUrl,
    database: drizzleAdapter(db,
      {provider:"sqlite",
        // Crucial. You need to explicitly stated the auth schema 
        schema
      }
    ),
    plugins:[
      // Disable better-Auth openAPI documentation during production
      openAPI({
        disableDefaultReference: IS_PRODUCTION
      })
    ],
    emailAndPassword:{
      enabled: true
    },
    advanced:{
      database:{
        // generateId:() => crypto.randomUUID() 
        generateId: 'uuid'
      },
      ipAddress:{
        ipAddressHeaders:['cf-connecting-ip'],
        // Insert your trusted proxies or ipAddress
        // trustedProxies:[]
      }
    },
    // execute a POST request to refresh your session
    // When the server down, unable to communicate. 
    // So need to login again. 
    session: {
        deferSessionRefresh: true 
    },
    // server side validation origin 
    // Better Auth trustedOrigins → Tells Better Auth it's OK to process the request
    // trustedOrigins:[
    //   baseUrlFE
    // ]
    trustedOrigins: ["http://localhost:3000"],

});