import test from "node:test"
import assert from "node:assert/strict"
import { POST } from "../app/api/contact/route"
const body={name:"Test technique",email:"test@example.com",company:"",phone:"",subject:"tech",message:"Un message de validation technique.",website:""}
function request(value:unknown=body,origin="https://ekwip.ma") {return new Request("https://ekwip.ma/api/contact",{method:"POST",headers:{"Content-Type":"application/json",Origin:origin},body:JSON.stringify(value)})}
test("contact: reject a foreign origin without delivery",async()=>{assert.equal((await POST(request(body,"https://example.com"))).status,403)})
test("contact: validate the required subject",async()=>{assert.equal((await POST(request({...body,subject:""}))).status,400)})
test("contact: reject an invalid email",async()=>{assert.equal((await POST(request({...body,email:"invalid"}))).status,400)})
test("contact: reject honeypot submissions",async()=>{assert.equal((await POST(request({...body,website:"spam"}))).status,400)})
test("contact: reject oversized input",async()=>{assert.equal((await POST(request({...body,message:"x".repeat(13000)}))).status,413)})
test("contact: no false success when provider is unconfigured",async()=>{
 const previous=process.env.RESEND_API_KEY;delete process.env.RESEND_API_KEY
 try {assert.equal((await POST(request())).status,503)} finally {if(previous!==undefined)process.env.RESEND_API_KEY=previous}
})
test("contact: provider rejection cannot produce success",async()=>{
 const previous=process.env.RESEND_API_KEY;const original=globalThis.fetch
 process.env.RESEND_API_KEY="re_test_placeholder"
 globalThis.fetch=async()=>new Response(JSON.stringify({name:"validation_error",message:"Rejected"}),{status:422,headers:{"Content-Type":"application/json"}})
 try {assert.equal((await POST(request())).status,502)} finally {globalThis.fetch=original;if(previous===undefined)delete process.env.RESEND_API_KEY;else process.env.RESEND_API_KEY=previous}
})
test("contact: acknowledge only an accepted delivery; no real email sent",async()=>{
 const previous=process.env.RESEND_API_KEY;const original=globalThis.fetch
 process.env.RESEND_API_KEY="re_test_placeholder"
 let payload:any
 globalThis.fetch=async(_input,init)=>{payload=JSON.parse(String(init?.body));return new Response(JSON.stringify({id:"mock-accepted-id"}),{status:200,headers:{"Content-Type":"application/json"}})}
 try {
  const response=await POST(request());assert.equal(response.status,200);assert.equal((await response.json()).success,true)
  assert.equal(payload.to,"sales@ekwip.ma");assert.equal(payload.reply_to,"test@example.com");assert.match(payload.text,/Un message de validation/)
 } finally {globalThis.fetch=original;if(previous===undefined)delete process.env.RESEND_API_KEY;else process.env.RESEND_API_KEY=previous}
})
