import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { posix } from "node:path";
import ts from "typescript";

const external = createRequire(import.meta.url);
export async function workflow(db) {
  let actor;
  const dependencies = {
    "@/lib/prisma": { prisma: db },
    "@/auth": { auth: async () => ({ user: { id:actor, email:actor+"@example.invalid",
      organizationId:actor==="buyer"?null:actor==="other"?"b":"a" } }) },
    "server-only": {},
    "next/cache": { revalidatePath() {}, unstable_cache:fn=>fn },
    "next/navigation": { redirect(path) { throw Error("Redirect "+path); } },
    "@/lib/r2": { isR2Configured:()=>false },
    "@/lib/buyer-notifications": { notifyBuyersOfProgress:async()=>{} },
    "@/app/actions/audit": { recordAuditEvent:async()=>{} },
    "@/lib/activity": { logActivity:async()=>{} },
  };
  function load(name) {
    if(Object.hasOwn(dependencies,name)) return dependencies[name];
    if(["react","zod","@prisma/client","path","crypto","node:crypto"].includes(name)) return external(name);
    if(name==="fs/promises") return {};
    assert(name.startsWith("@/"),"Unexpected dependency "+name);
    const code=readFileSync(new URL("../src/"+name.slice(2)+".ts",import.meta.url),"utf8");
    const {outputText}=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}});
    const exports=dependencies[name]={};
    new Function("exports","require","process",outputText)(exports,id=>load(id.startsWith(".")?posix.join(posix.dirname(name),id):id),{env:{}});
    return exports;
  }
  const action=name=>load("@/app/actions/"+name);
  async function as(id,fn,...args) {
    actor=id;
    const result=await fn(...args);
    assert(result && !result.error && result.success!==false,id+" "+fn.name+" "+result?.error);
    return result.data??result;
  }
  const form=values=>{
    const body=new FormData();
    for(const [key,value] of Object.entries({office:"a",...values})) body.set(key,value);
    return body;
  };
  await db.user.create({data:{id:"buyer",email:"buyer@example.invalid"}});

  const manual=action("quotation");
  const details={buyerName:"Branch",buyerEmail:"branch@example.invalid",styleCode:"BR",styleDescription:"Polo",garmentCategory:"Knits"};
  const officeInquiry=await as("senior",manual.createInquiry,details);
  assert(officeInquiry.inquiryId);
  assert((await manual.createInquiry({...details,buyerEmail:"invalid"})).error);
  const inquiry=action("inquiry");
  const {id}=await as("buyer",inquiry.createOrUpdateDraftInquiry,{recipientOrgIds:["a"],title:"Cotton tees",targetTotalQty:100,
    targetDeliveryDate:"2031-04-01",requiredExFactoryDate:"2031-03-01",
    styles:[{buyerStyleCode:"TEE",productName:"Cotton tee",quantity:100,sizeBreakdown:{M:100},targetPrice:5}]});
  assert.match((await inquiry.submitInquiry(id)).error,/buyer profile/);
  await db.buyerProfile.create({data:{userId:"buyer",email:"buyer@example.invalid",companyName:"Test buyer"}});
  await as("buyer",inquiry.submitInquiry,id);
  const {id:recipientId}=await db.inquiryRecipient.findFirstOrThrow({where:{inquiryId:id}});
  await as("head",inquiry.assignInquiryRecipient,{recipientId,assignedUserId:"merchant",teamId:"t",previous:"",previousTeam:""});
  // Reproduce legacy acceptance with a partial snapshot and no supplier response.
  await db.inquiry.update({where:{id},data:{status:"ACCEPTED",buyerRespondedAt:new Date(),
    approvalSnapshots:{create:{quotationId:"legacy",quotationNumber:"LEGACY",quotationVersion:1,
      approvedPrice:5,approvedQuantities:[{qty:50,price:5}],approvedByUserId:"md",approvedByName:"Test MD"}}}});
  await db.inquiryRecipient.update({where:{id:recipientId},data:{status:"ACCEPTED"}});
  actor="merchant";
  assert.match((await inquiry.convertInquiryToOrder(id,recipientId)).error,/No accepted supplier response/);
  assert((await inquiry.reopenLegacyInquiry(recipientId)).error);
  const workspace=await as("owner",inquiry.getFactoryInquiryWorkspace,id);
  assert.equal(workspace.recipient.canReopen,true);
  await as("owner",inquiry.reopenLegacyInquiry,recipientId);
  assert((await inquiry.reopenLegacyInquiry(recipientId)).error);
  assert.equal(await db.inquiryApprovalSnapshot.count({where:{inquiryId:id}}),1);
  assert.equal(await db.inquiryActivityEvent.count({where:{inquiryId:id,action:"REOPENED_FOR_PRICING"}}),1);
  assert((await inquiry.convertInquiryToOrder(id,recipientId)).error);
  console.log("Legacy RFQ pricing recovery and duplicate prevention passed");
  const response=await as("merchant",inquiry.saveSupplierResponseDraft,{recipientId,quotedPrice:5,previousRevision:"",currency:"USD",leadTimeDays:30,moq:100});
  const review={recipientId,responseId:response.id,revision:response.revision};
  await as("merchant",inquiry.submitSupplierResponseForApproval,review);
  actor="lead";
  assert((await inquiry.approveAndSubmitSupplierResponse(review)).error);
  await as("md",inquiry.approveAndSubmitSupplierResponse,review);
  await as("buyer",inquiry.buyerAcceptSupplierResponse,review);
  actor="owner";
  assert((await inquiry.reopenLegacyInquiry(recipientId)).error);
  const {orderId}=await as("merchant",inquiry.convertInquiryToOrder,id,recipientId);
  const order=await db.order.findUniqueOrThrow({where:{id:orderId},include:{lineItems:true,stages:{orderBy:{sequence:"asc"}}}});
  assert.equal(order.buyerName,"Test buyer");
  assert.equal(order.merchandiserUserId,"merchant");
  assert.equal(order.lineItems[0].totalQty,100);
  assert(order.stages.length);
  console.log("Buyer inquiry, assignment, price approval, acceptance and conversion passed");
  const ops=action("operations");
  await as("owner",ops.operate,{},form({op:"floor",order:orderId,employee:"floor"}));
  const request=await db.materialRequisition.create({data:{organizationId:"a",orderId,requestedByUserId:"merchant",
    requisitionNumber:"TEST-1",category:"YARN_INDENT",items:{create:{itemName:"Cotton",requiredQty:30,uom:"kg"}}},include:{items:true}});
  async function purchase(person,values) {
    const req=await db.materialRequisition.findUniqueOrThrow({where:{id:request.id}});
    return as(person,ops.operate,{},form({req:req.id,version:req.updatedAt.toISOString(),...values}));
  }
  await purchase("merchant",{op:"purchase",decision:"submit"});
  await purchase("manager",{op:"purchase",decision:"approve"});
  await purchase("manager",{op:"purchase",decision:"issue"});
  for(const quantity of [10,30]) await purchase("merchant",{op:"receipt",item:request.items[0].id,quantity});
  assert.equal((await db.requisitionItem.findUniqueOrThrow({where:{id:request.items[0].id}})).receivedQty,30);
  console.log("Purchase request, manager approval, issue and staged receipt passed");
  const sample=action("sample");
  const {sampleId}=await as("merchant",sample.createSampleRequest,{orderId,styleCode:"TEE",styleName:"Cotton tee",sampleType:"PP_SAMPLE"});
  for(const person of ["assistant","senior","other"]) {
    actor=person;
    assert((await sample.getSampleDetail(sampleId)).error,person+" should not see the unassigned sample");
  }
  actor="floor";
  assert((await ops.recordOutput({},form({line:order.lineItems[0].id,stage:order.stages[0].id,quantity:1}))).error);
  await as("merchant",sample.startSampleDevelopment,sampleId);
  await as("merchant",sample.performInternalReview,sampleId,{decision:"PASS",checklist:{
    fitVerified:true,measurementsVerified:true,fabricVerified:true,colorVerified:true,
    constructionVerified:true,trimsVerified:true,packagingVerified:true}});
  await as("merchant",sample.dispatchSampleWithTracking,sampleId,{courierCarrier:"Test",courierAwb:"AWB-01"});
  await as("merchant",sample.logSampleDelivery,sampleId,{});
  await as("merchant",sample.reviewSampleByBuyer,sampleId,{decision:"REVISION_REQUIRED",comments:"Change collar fit"});
  const revised=await db.sampleRequest.findUniqueOrThrow({where:{id:sampleId}});
  assert.equal(revised.currentRevision,2);
  assert.equal(revised.isProductionReleased,false);
  await as("merchant",sample.startSampleDevelopment,sampleId);
  await as("merchant",sample.performInternalReview,sampleId,{decision:"PASS",checklist:{
    fitVerified:true,measurementsVerified:true,fabricVerified:true,colorVerified:true,
    constructionVerified:true,trimsVerified:true,packagingVerified:true}});
  await as("merchant",sample.dispatchSampleWithTracking,sampleId,{courierCarrier:"Test",courierAwb:"AWB-02"});
  await as("merchant",sample.logSampleDelivery,sampleId,{});
  console.log("External sample revision, repeat review and delivery passed");
  await as("merchant",sample.reviewSampleByBuyer,sampleId,{decision:"APPROVE",comments:"Written confirmation"});
  await as("lead",sample.releaseSampleToProduction,sampleId);
  for(const stage of order.stages) await as("floor",ops.recordOutput,{},form({line:order.lineItems[0].id,stage:stage.id,quantity:100}));
  const pack=action("export-packing");
  await as("merchant",pack.savePackingList,{orderId,packingDate:new Date(),cartonLines:[{cartonRange:"1-10",styleCode:"TEE",color:"Blue",size:"M",pcsPerCarton:10,cartonCount:10,lengthCm:40,widthCm:30,heightCm:20,netWeightPerCartonKg:2,grossWeightPerCartonKg:3}]});
  const {id:packing}=await db.packingList.findFirstOrThrow({where:{orderId}});
  await as("merchant",pack.finalisePackingListAction,packing);
  const {shippingAction}=action("shipments");
  const ship=async (person,op,values={},deny=false)=>{
    const plan=await db.shipmentPlan.findFirst({where:{orderId}});
    const body=form({op,order:orderId,revision:plan?.revision??0,...values});
    if(deny){actor=person;assert((await shippingAction({},body)).error);return;}
    await as(person,shippingAction,{},body);
  };
  await ship("head","setup",{packing,inspector:"lead",coordinator:"merchant"});
  await ship("lead","inspect",{decision:"HOLD",finding:"Correct labels"});
  await ship("merchant","documents",{reference:"DOC-1"});
  await ship("head","release",{},true);
  await ship("lead","inspect",{decision:"PASSED",finding:"Labels checked"});
  await ship("md","release");
  const shippedOn=new Date().toISOString().slice(0,10);
  await ship("merchant","dispatch",{reference:"A",pieces:40,shippedOn});
  await ship("merchant","dispatch",{reference:"B",pieces:61,shippedOn},true);
  await ship("merchant","dispatch",{reference:"B",pieces:60,shippedOn});
  assert.equal((await db.order.findUniqueOrThrow({where:{id:orderId}})).orderStatus,"COMPLETED");
  console.log("Production, packing, QC hold, documents, release and split shipment passed");
  // Simulate the invitation email and cookie locally without contacting a provider.
  let link;
  dependencies["@/lib/email-templates"] = { teamInviteEmail: ({acceptUrl}) => {
    link = new URL(acceptUrl, "https://example.invalid").searchParams.get("token");
    return {subject:"Synthetic invitation", html:""};
  }};
  dependencies["next/headers"] = {cookies:async()=>({get:()=>({value:link})})};
  const {inviteMember}=action("settings");
  const {acceptInviteAction}=action("invite");
  const {staffRoles,titleNames}=load("@/lib/team-access");
  actor="merchant";
  assert((await inviteMember("test@example.invalid","MANAGING_DIRECTOR")).error);
  actor="owner";
  await db.officeTeam.create({data:{id:"foreign",organizationId:"b",name:"Other office"}});
  for (const [role,team] of [["TEAM_LEADER",""],["TEAM_LEADER","foreign"],["BUYER",""],["UNKNOWN",""]]) {
    assert((await inviteMember("test@example.invalid",role,team,"a")).error);
  }
  assert.equal(await db.teamInvite.count({where:{invitedEmail:"test@example.invalid"}}),0);
  for(const selection of Object.keys(staffRoles)) {
    const id="new-"+selection.toLowerCase();
    const email=id+"@example.invalid";
    const team=selection==="TEAM_LEADER" || selection==="MERCHANDISING_MANAGER" ? "t" : "";
    await db.user.create({data:{id,email}});
    actor="owner";
    assert.match((await inviteMember(email,selection,team,"a")).error,/delivery failed/);
    const invited=await db.teamInvite.findFirstOrThrow({where:{invitedEmail:email}});
    await as(id,acceptInviteAction,invited.id);
    const member=await db.orgMembership.findFirstOrThrow({where:{userId:id,organizationId:"a"},include:{position:true,teamSeats:true}});
    assert.equal(member.role,selection==="OWNER"||selection==="PRODUCTION_DEPARTMENT"?selection:"MARKETING_DEPARTMENT");
    assert.equal(member.position?.title,Object.hasOwn(titleNames,selection)?selection:undefined);
    assert.deepEqual(member.teamSeats.filter(s=>s.leads).map(s=>s.teamId),team?[team]:[]);
  }
  const {changeWork}=action("teams");
  const promote=form({op:"staffRole",employee:"new-production_department",previous:"PRODUCTION_DEPARTMENT",title:"SENIOR_MERCHANDISER",team:""});
  actor="merchant";
  assert((await changeWork({},promote)).error);
  await as("owner",changeWork,{},promote);
  assert.equal((await db.officePosition.findFirstOrThrow({where:{userId:"new-production_department"}})).title,"SENIOR_MERCHANDISER");
  console.log("All office invitation roles, title plus leadership, team isolation and owner edits passed");
  return orderId;
}
