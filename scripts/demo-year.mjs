import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// No connection or command-line entry point. The caller supplies a verified office.
export async function demoYear(db,{organizationId,owner,merchants,review=false,batch=0}) {
  const prefix=review && batch ? "TL-LOAD-"+batch+"-" : "TL-DEMO-";
  const clock=new Date();
  const day=offset=>new Date(Date.UTC(clock.getUTCFullYear(),clock.getUTCMonth(),clock.getUTCDate()+offset));
  const products=[
    ["Rib crew tee","Cotton jersey",180,4.85],["Zip hoodie","Brushed fleece",320,13.4],
    ["Pique polo","Cotton pique",220,7.2],["Lounge jogger","French terry",280,9.65],
    ["Relaxed overshirt","Cotton twill",240,12.5],["Performance tank","Poly mesh",150,5.1],
  ];
  const names=["Alder Outfitters","Coastline Studio","Sora Athletics","Fieldwork Supply","Pine & Loom"];
  const stages=["Cutting","Sewing","Finishing","Inspection","Packing"];
  const data={order:[],orderLineItem:[],orderStage:[],stageProgressLog:[],packingList:[],cartonItem:[],shipmentPlan:[],dispatch:[],teamAllocation:[],floorAssignment:[],orderBuyerAccess:[]};
  const admin={organizationId};
  for(let i=0;i<120;i++){
    const n=String(i+1).padStart(3,"0");
    const poNumber=prefix+n;
    const orderId=randomUUID(), line=randomUUID(),packing=randomUUID();
    const [styleName,fabricType,fabricGsm,unitPrice]=products[i%products.length];
    const merchant=merchants[i%merchants.length];
    const qty=100*(8+(i*31+i*i*3)%61);
    const completed=i<96, partial=i>=117;
    const ship=completed ? -325+Math.floor(i*323/95) : -1;
    const due=completed ? ship+(i%6===0?-3:2+i%4) : i<100 ? i-100 : (i-100)*3;
    const start=completed ? Math.max(-364,ship-39-i%19) : -55+((i*17)%54);
    const fraction=completed||partial ? 5 : ((i*7)%20)/4;
    const times={createdAt:day(start),updatedAt:day(completed?ship:0)};
    data.order.push({...admin,...times,id:orderId,poNumber,buyerName:"Demo / "+names[i%5],deadline:day(due),
      merchandiserUserId:merchant,incoterms:"FOB",portOfLoading:"Karachi",paymentTerms:"Net 30",
      orderStatus:completed?"COMPLETED":partial?"READY_FOR_SHIPMENT":fraction>=4?"PACKING":fraction?"IN_PRODUCTION":"CONFIRMED"});
    const color=["Ink","Sage","Ecru","Clay"][i%4];
    data.orderLineItem.push({...admin,...times,orderId,id:line,itemCode:"D"+n,styleName,fabricType,fabricGsm,color,unitPrice,
      totalQty:qty,sizeBreakdown:{S:qty*.2,M:qty*.4,L:qty*.3,XL:qty*.1}});
    for(const [index,name] of stages.entries()){
      const id=randomUUID();
      data.orderStage.push({...admin,...times,id,orderId,name,sequence:index+1,isFinal:index===4});
      const quantity=Math.round(qty*Math.max(0,Math.min(1,fraction-index)));
      const loggedAt=day(start+Math.floor((ship-start)*(index+1)/6));
      if(quantity) data.stageProgressLog.push({...admin,orderStageId:id,orderLineItemId:line,quantity,loggedAt,
        createdAt:loggedAt,updatedAt:loggedAt,loggedByUserId:merchant,operatorUnit:"TL-DEMO",stageStatus:quantity===qty?"COMPLETED":"IN_PROGRESS"});
    }
    if(completed||partial){
      const date=day(ship-1), boxes=qty/20;
      data.packingList.push({...admin,id:packing,orderId,packingListNumber:poNumber+"-PL",packingDate:date,
        createdAt:date,updatedAt:date,finalisedAt:date,validatedAt:date,status:"FINALISED",isValidated:true,
        totalCartons:boxes,totalPcsPacked:qty,totalNetWeightKg:boxes*6,totalGrossWeightKg:boxes*7,totalCbm:boxes*.048});
      data.cartonItem.push({packingListId:packing,cartonRange:"1-"+boxes,cartonNumberStart:1,cartonNumberEnd:boxes,
        totalCartonCount:boxes,styleCode:"D"+n,color,pcsPerCarton:20,totalPcsInSlab:qty,netWeightPerCartonKg:6,
        grossWeightPerCartonKg:7,lengthCm:60,widthCm:40,heightCm:20,calculatedCbm:boxes*.048,cbmPerCarton:.048});
      data.shipmentPlan.push({...admin,orderId,packingListId:packing,inspectorId:owner,coordinatorId:merchant,
        state:"RELEASED",finding:"Synthetic inspection",documentRef:poNumber+"-DOC"});
      data.dispatch.push({...admin,orderId,reference:poNumber+"-SHIP",shippedOn:day(ship),createdAt:day(ship),
        pieces:partial?qty*.6:qty,recordedBy:merchant});
    }
    if(review){
      data.teamAllocation.push({...admin,orderId,teamId:"t"});
      if(!completed && i<102)data.floorAssignment.push({...admin,orderId,userId:"floor"});
      if(i>=88)data.orderBuyerAccess.push({...admin,orderId,buyerUserId:"viewer",buyerEmail:"viewer@example.invalid",
        grantedByUserId:owner,status:"ACCEPTED",acceptedAt:day(start)});
    }
  }
  await db.$transaction(async tx=>{
    assert.equal(await tx.order.count({where:{organizationId,poNumber:{startsWith:prefix}}}),0,"Demo orders already present");
    assert.equal(await tx.orgMembership.count({where:{organizationId,deletedAt:null,userId:{in:[owner,...merchants]},role:{in:["OWNER","MARKETING_DEPARTMENT"]}}}),1+merchants.length);
    for(const [model,rows] of Object.entries(data))if(rows.length){
      const result=await tx[model].createMany({data:rows});
      assert.equal(result.count,rows.length);
    }
    assert.equal(await tx.order.count({where:{organizationId,poNumber:{startsWith:prefix}}}),120);
  },{timeout:120000,isolationLevel:"Serializable"});
  if(!batch)console.log("Synthetic year",Object.fromEntries(Object.entries(data).map(([key,rows])=>[key,rows.length])));
}
