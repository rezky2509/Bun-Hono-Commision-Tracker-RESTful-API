import { describe, it, expect, beforeAll, afterEach } from "bun:test";
import app from "../index";
import { AuthHeaders, signInTest, signOutTest } from "./helper/auth";
import { SalesTranscation } from "../types/types";
import { createSales } from "../validator/salesTransaction.validator";

const BASE = "http://localhost:3060/api/v1";

let HEADERS: AuthHeaders; 

// Using pre-registered Agent and Agent Code
const validSale: createSales = {
  student_name: "Jane Doe",
  agent_name: "CHE NABILAH",
  agent_code: "DSQ223",
  transaction_date: "2026-10-08",
  target_account: "ACC-12345",
  gross_payment: 1500.5,
};

// Using uknown so that any miss type can be detected
function postSale(body: unknown, headers: Record<string, string> = {}) {
  console.log(body)
  const req = new Request(`${BASE}/sales`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  })
  console.log("before fetch:", req.headers.get("content-type"))
  return app.fetch(req)
}


describe("POST /sales", () => {
  it("returns 401 without a bearer token", async () => {
    const res = await postSale(validSale);
    expect(res.status).toBe(401);
  });

  it("creates a sale with a valid body and token", async () => {
    const header = await signInTest()
    console.log(`Checking body`)
    const res = await postSale(validSale,header);
    console.log(res)
    expect(res.status).toBe(201)
    const body = await res.json()
    console.log(body)
    // console.error(body)
  });

  it("returns an error when the agent name and code do not match", async () => {
    const header = await signInTest()
    const res = await postSale(
      // Alter agent_code to "Invalid Code"
      { ...validSale, agent_code: "INVALID-CODE" },
      header
    )
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe("Agent code provided is invalid")
  })

it("rejects a missing required field", async () => {
  const header = await signInTest()
  const res = await postSale({...validSale, student_name:""}, header)
  const body = await res.json()
  expect(res.status).toBe(400)
  expect(Array.isArray(body.error)).toBe(true)
  // expect(body.error).toContain("Invalid input: expected string, received undefined")
});

  it("rejects a non-numeric gross_payment", async () => {
  const header = await signInTest()
    const res = await postSale(
      { ...validSale, gross_payment:"agasg"},header);
    expect(res.status).toBe(400);
    const body = await res.json()
    expect(body.error).toBeDefined()
  });

  it("rejects an agent_code that consist only one character", async () => {
  const header = await signInTest()
    const res = await postSale(
      { ...validSale, agent_code: "A" },header
    );
    expect(res.status).toBe(400);
  });

  it("rejects an invalid transaction_date", async () => {
      const header = await signInTest()
    const res = await postSale(
      { ...validSale, transaction_date: "not-a-date" },
      header
    );
    expect(res.status).toBe(400);
  });
  
  it("rejects an invalid transaction_date", async () => {
      const header = await signInTest()
      const res = await postSale(
        { ...validSale, transaction_date: "01/02/2026" },
        header
      );
    expect(res.status).toBe(400);
  });
});


// If the Record is optional, you can use the Partial syntax
function getSales(query: Partial<Record<string, string>> = {},header: Record<string, string>, path?:string){
  let paramsString = null

  // Check the object 
  // Whether the key and value pair object is exist or not
  if(!Object.keys(query).length){
    paramsString = undefined
  }else{
    // Making sure the urlSearch is key and value pair by enforcing the type
    console.log('The Query params')
    paramsString = new URLSearchParams(query as Record<string,string>).toString()
  }
  const fullURL =  new Request(`${BASE}/sales${path ? path : ''}${paramsString ? `?${paramsString}` : ""}`, {
      method: "GET",
      headers: header
    })
  console.log(`The full URL ${fullURL.url}`)
  return app.fetch(
    new Request(`${BASE}/sales${path ? path : ''}${paramsString ? `?${paramsString}` : ""}`, {
      method: "GET",
      headers: header
    })
  );
}

describe("GET /sales", () => {
  it("returns 401 without a bearer token", async () => {
    const res = await app.fetch(
      new Request(`${BASE}/sales?page=1&month=10&year=2026`, { method: "GET" })
    );
    expect(res.status).toBe(401);
  });

  it("returns 200 for valid query parameters", async () => {
    const header = await signInTest()
    const res = await getSales({ page: "1", month: "10", year: "2026" },header);
    expect(res.status).toBe(200);
  });

  it("returns 400 when month is greater than 12", async () => {
    const header = await signInTest()
    const res = await getSales({ page: "1", month: "13", year: "2026" },header);
    expect(res.status).toBe(400);
  });

  it("returns 400 when month is 0", async () => {
    const header = await signInTest()
    const res = await getSales({ page: "1", month: "0", year: "2026" },header);
    expect(res.status).toBe(400);
  });

  it("returns 400 when page is not a number", async () => {
  const header = await signInTest()
    const res = await getSales({ page: "abc", month: "10", year: "2026" },header);
    expect(res.status).toBe(400);
  });

  it("returns 400 when year is not a number", async () => {
    const header = await signInTest()
    const res = await getSales({ page: "1", month: "10", year: "twenty" },header);
    expect(res.status).toBe(400);
  });
});

describe("GET /sales/salesPerWeek", () => {
  // reuse the function just concate it later
  const PATH = "/salesPerWeek";

  it("returns 401 without a bearer token", async () => {
    const res = await getSales({ year: "2026", month: "10", week: "1" },{},PATH);
    expect(res.status).toBe(401);
  });

  it("returns 200 for valid query parameters", async () => {
    const header = await signInTest()
    const res = await getSales({ year: "2026", month: "09", week: "1" },header,PATH);
    expect(res.status).toBe(200);
  });

  it("returns 200 for the boundary weeks 1 and 4", async () => {
    const header = await signInTest()
    expect((await getSales({ year: "2026", month: "10", week: "4" },header,PATH)).status).toBe(200);
    expect((await getSales({ year: "2026", month: "10", week: "1" },header,PATH)).status).toBe(200);
  });

  it("returns 400 when week is 0", async () => {
    const header = await signInTest()
    const res = await getSales({ year: "2026", month: "10", week: "0" },header,PATH);
    expect(res.status).toBe(400);
  });

  it("returns 400 when week is 5", async () => {
    const header = await signInTest()
    const res = await getSales({ year: "2026", month: "10", week: "5" },header,PATH);
    expect(res.status).toBe(400);
  });

  it("returns 400 when week is not a number", async () => {
    const header = await signInTest()
    const res = await getSales({ year: "2026", month: "10", week: "first" },header,PATH);
    expect(res.status).toBe(400);
  });

  it("returns 400 when month is 13", async () => {
    const header = await signInTest()
    const res = await getSales({ year: "2026", month: "13", week: "first" },header,PATH);
    expect(res.status).toBe(400);
  });

  it("returns 400 when year is not a number", async () => {
    const header = await signInTest()
    const res = await getSales({ year: "twenty", month: "13", week: "first" },header,PATH);
    // const res = await getFrom(PATH, { year: "twenty", month: "10", week: "1" });
    expect(res.status).toBe(400);
  });

  it("returns 400 when week is missing", async () => {
    const header = await signInTest()
    const res = await getSales({ year: "twenty", month: "13"},header,PATH);
    expect(res.status).toBe(400);
  });
});


describe("GET /sales/agents-performance", () => {
  const PATH = "/agents-performance";

  it("returns 401 without a bearer token", async () => {
    const res = await getSales({},{},PATH);
    // const res = await getSales(PATH, {}, {});
    expect(res.status).toBe(401);
  });

  it("returns 200 for a signed-in user", async () => {
    const header = await signInTest()
    const res = await getSales({},header,PATH);
    expect(res.status).toBe(200);
  });

  it("returns a result for an authenticated request", async () => {
    const header = await signInTest()
    const res = await getSales({},header,PATH);
    const body = await res.json()
    // expect(res.body).toHaveProperty("result");
    expect(body.status).toBe("Success");
    expect(Array.isArray(body.result)).toBe(true);

    // Check if each result conent property of below
    for (const agent of body.result) {
      expect(agent).toHaveProperty("agent_code");
      expect(agent).toHaveProperty("agent_name");
      expect(agent).toHaveProperty("total_sales");
    }
  });
});
  
describe("GET /sales/agents-sales-performance", () => {
  const PATH = "/agents-sales-performance";

  it("returns 401 without a bearer token", async () => {
    const res = await getSales({ start_date: "2026-01-01", end_date: "2026-01-31" }, {},PATH);
    expect(res.status).toBe(401);
  });

  it("returns 200 with a valid date range and no name", async () => {
    const header = await signInTest()
    // This part need to insert valid date range.
    // Please look up on the database
    const res = await getSales({ start_date: "2025-08-01", end_date: "2025-09-31" }, header,PATH);
    const body = await res.json()
    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
  });

  it("returns 200 with a name filter", async () => {
    const header = await signInTest()
    const res = await getSales({ start_date: "2025-07-01", end_date: "2025-10-31",agent_name:"IZIANA ISMAIL"}, header,PATH);
    expect(res.status).toBe(200);
  });

  it("returns 400 when start_date is missing", async () => {
    const header = await signInTest()
    const res = await getSales({ end_date: "2026-01-31",name:"IZIANA"}, header,PATH);
    expect(res.status).toBe(400);
  });

  it("returns 400 when end_date is missing", async () => {
    const header = await signInTest()
    const res = await getSales({ start_date: "2026-01-31",name:"IZIANA"}, header,PATH);
    expect(res.status).toBe(400);
  });

  it("returns 400 when the date format is not YYYY-MM-DD", async () => {
    const header = await signInTest()
    const res = await getSales({ start_date: "01/01/2026", end_date: "2026-01-31"}, header,PATH);
    expect(res.status).toBe(400);
  });

  it("returns 400 when start_date is not a real date", async () => {
    const header = await signInTest()
    const res = await getSales({ start_date: "2026-13-45", end_date: "2026-01-31"}, header,PATH);
    expect(res.status).toBe(400);
  });

  
  it("returns the expected envelope for a valid request and contain result", async () => {
    const header = await signInTest()
    const res = await getSales({ start_date: "2026-01-01", end_date: "2026-10-10"}, header,PATH);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(Array.isArray(body.result)).toBe(true)
  });
});

describe("GET /agents-weekly", () => {
  const PATH = '/agents-weekly'
  it("returns 401 without auth headers", async () => {
    // const res = await getAgentsWeekly(VALID_WEEKLY_QUERY, {});
    const res = await getSales({ start_date: "2026-01-01", end_date: "2026-10-10"},{},PATH);
    expect(res.status).toBe(401);
  });

  it("returns 200 with all query parameters", async () => {
    const header = await signInTest()
    // const res = await getAgentsWeekly(VALID_WEEKLY_QUERY);
    // const res = await getSales({ start_date: "2026-01-01", end_date: "2026-10-10",agent_name:'CHE NABILAH'},header,PATH);
    const res = await getSales({ year:'2025',month:'10',week:'1',agent_name:'ZUNAINI ZAINI'},header,PATH);
    const body = await res.json()
    console.log(body)
    // expect(res.status).toBe(200);
  });

  // it("returns the expected envelope", async () => {
  //   const res = await getAgentsWeekly(VALID_WEEKLY_QUERY);
  //   const body = await res.json();
  //   expect(body.status).toBe("Success");
  //   expect(Array.isArray(body.result)).toBe(true);
  // });

  // it("returns 400 when month is missing", async () => {
  //   const { month, ...query } = VALID_WEEKLY_QUERY;
  //   expect((await getAgentsWeekly(query)).status).toBe(400);
  // });

  // it("returns 400 when year is missing", async () => {
  //   const { year, ...query } = VALID_WEEKLY_QUERY;
  //   expect((await getAgentsWeekly(query)).status).toBe(400);
  // });

  // it("returns 400 when week is missing", async () => {
  //   const { week, ...query } = VALID_WEEKLY_QUERY;
  //   expect((await getAgentsWeekly(query)).status).toBe(400);
  // });

  // it("returns 400 when agent_name is missing", async () => {
  //   const { agent_name, ...query } = VALID_WEEKLY_QUERY;
  //   expect((await getAgentsWeekly(query)).status).toBe(400);
  // });

  // it("returns 400 when month is 13", async () => {
  //   expect((await getAgentsWeekly({ ...VALID_WEEKLY_QUERY, month: "13" })).status).toBe(400);
  // });

  // it("returns 400 when week is 5", async () => {
  //   expect((await getAgentsWeekly({ ...VALID_WEEKLY_QUERY, week: "5" })).status).toBe(400);
  // });

  // it("returns 400 when year is not a number", async () => {
  //   expect((await getAgentsWeekly({ ...VALID_WEEKLY_QUERY, year: "twenty" })).status).toBe(400);
  // });
});