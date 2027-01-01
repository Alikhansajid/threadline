import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const shift = (date, days) => new Date(date.getTime() + days * 86400000);
const round = n => Math.round(n * 100) / 100;
const steps = [
  ["FABRIC_BOOKING", "Fabric booking", -35],
  ["PP_APPROVAL", "Pre-production approval", -28],
  ["PLANNED_CUTTING_DATE", "Cutting", -21],
  ["SEWING_START", "Sewing", -15],
  ["FINAL_INSPECTION", "Final inspection", -2],
  ["EX_FACTORY_DATE", "Ex-factory", 0],
];

// Only attach to the existing, explicitly labelled demo-year orders.
export async function demoMerchandising(db, organizationId) {
  const office = { organizationId };
  const now = new Date();
  const rows = {
    taTemplate: [], taTemplateMilestone: [], orderTaSchedule: [], milestoneExecution: [],
    sampleRequest: [], sampleRevision: [], quotation: [], quotationRevision: [], quotationSlab: [],
    styleBOM: [], bOMItem: [], materialRequisition: [], requisitionItem: [],
  };
  await db.$transaction(async tx => {
    const orders = await tx.order.findMany({
      where: { ...office, deletedAt: null, poNumber: { startsWith: "TL-DEMO-" }, buyerName: { startsWith: "Demo / " } },
      include: { lineItems: { where: { deletedAt: null } }, stages: { orderBy: { sequence: "asc" } } },
      orderBy: { poNumber: "asc" },
    });
    assert.equal(orders.length, 120);
    const dispatches = await tx.dispatch.findMany({where:{...office,orderId:{in:orders.map(o=>o.id)}}});
    const progress = await tx.stageProgressLog.findMany({where:{...office,operatorUnit:"TL-DEMO",
      orderStageId:{in:orders.flatMap(o=>o.stages.map(s=>s.id))}}});
    const templateId = randomUUID();
    rows.taTemplate.push({ ...office, id: templateId, name: "TL-DEMO-Knits", productCategory: "Knitwear" });
    for (const [milestoneType,name,daysOffsetFromTarget] of steps) {
      rows.taTemplateMilestone.push({templateId,milestoneType,name,daysOffsetFromTarget,isCriticalPath:true});
    }
    // Twelve historical examples plus twelve current orders in different phases.
    for (const [i, order] of orders.entries()) {
      if (i < 96 ? i % 8 !== 0 : i % 2 !== 0) continue;
      const { id: orderId, poNumber: ref, deadline, createdAt, merchandiserUserId: user } = order;
      assert.equal(ref, "TL-DEMO-" + String(i+1).padStart(3,"0"));
      assert(user && order.lineItems.length === 1 && order.stages.length === 5);
      const [item] = order.lineItems;
      const { itemCode: styleCode, styleName, totalQty: qty, unitPrice } = item;
      const link = { ...office, orderId };
      const shipment = dispatches.find(d=>d.orderId===orderId);
      const finished = shipment?.pieces === qty;
      const updatedAt = finished ? shipment.shippedOn : now;
      const stageDates = order.stages.map(stage=>progress.find(log=>log.orderStageId===stage.id)?.loggedAt);
      const scheduleId = randomUUID();
      const dates = [shift(createdAt,-5), shift(createdAt,-1), stageDates[0], stageDates[1], stageDates[3], finished ? updatedAt : null];
      const executions = steps.map(([milestoneType,name,daysOffset],index)=>{
        const plannedDate = shift(deadline,daysOffset);
        const actualDate = dates[index] ?? null;
        const status = actualDate ? "COMPLETED" : plannedDate < now ? "DELAYED" : plannedDate < shift(now,5) ? "AT_RISK" : "ON_TRACK";
        return { ...office,scheduleId,milestoneType,name,daysOffset,plannedDate,actualDate,status,
          varianceDays: actualDate ? Math.round((actualDate-plannedDate)/86400000) : 0,
          responsibleUserId:user, isCriticalPath:true,notes:JSON.stringify({anchor:"EX_FACTORY",text:ref}) };
      });
      const overallStatus = ["DELAYED","AT_RISK","ON_TRACK"].find(status=>executions.some(e=>e.status===status)) ?? "COMPLETED";
      rows.orderTaSchedule.push({...link,id:scheduleId,templateId,createdAt,updatedAt,targetExFactoryDate:deadline,
        targetPcd:shift(deadline,-21),overallStatus});
      rows.milestoneExecution.push(...executions);

      const sampleRequestId = randomUUID();
      const status = finished ? "APPROVED" : ["IN_DEVELOPMENT","INTERNAL_REVIEW","READY_FOR_DISPATCH","UNDER_BUYER_REVIEW"][(i/2)%4];
      const sampleDate = finished ? shift(createdAt,-10) : createdAt;
      const sampleEnd = finished ? shift(createdAt,-1) : now;
      rows.sampleRequest.push({...link,id:sampleRequestId,sampleNumber:ref+"-S",styleCode,styleName,
        sampleType:finished?"PP_SAMPLE":"PHOTO",status,buyerName:order.buyerName,colorway:item.color,
        assignedUserId:user,priority:i%6===0?"HIGH":"NORMAL",size:"M",sampleCostUSD:round(unitPrice*2),
        targetDate:finished?sampleEnd:shift(now,i%9-2),createdAt:sampleDate,updatedAt:sampleEnd});
      rows.sampleRevision.push({...office,sampleRequestId,revisionNumber:1,status,createdAt:sampleDate,updatedAt:sampleEnd,
        rejectionTags:[],rejectionAttachments:[],developmentNotes:ref+" / "+item.fabricType,internalCost:round(unitPrice*2)});

      const quotationId = randomUUID(), quotationRevisionId = randomUUID();
      const quoteDates = {createdAt:shift(createdAt,-14),updatedAt:createdAt};
      rows.quotation.push({...office,...quoteDates,id:quotationId,quotationNumber:ref+"-Q",convertedOrderId:orderId,
        buyerName:order.buyerName,styleCode,styleDescription:styleName,validUntil:shift(createdAt,14),
        status:"CONVERTED_TO_ORDER",targetExFactoryDate:deadline});
      rows.quotationRevision.push({...office,createdAt:quoteDates.createdAt,id:quotationRevisionId,quotationId,revisionNumber:1,notes:ref+" FOB Karachi"});
      for(const [minQuantity,maxQuantity,multiplier] of [[100,qty-1,1.06],[qty,qty*2-1,1],[qty*2,null,0.96]]){
        const price=round(unitPrice*multiplier);
        rows.quotationSlab.push({quotationRevisionId,minQuantity,maxQuantity,unitPriceUSD:price,fobPrice:price,marginPct:0.12});
      }

      const bomId = randomUUID(), requisitionId = randomUUID();
      const kg = round(item.fabricGsm * 1.6 / 1000);
      const fabric = round(qty*kg*1.05);
      const received = !!stageDates[0];
      rows.styleBOM.push({...link,id:bomId,styleCode,styleName,totalOrderPcs:qty,totalCalculatedFabricKg:fabric,createdAt,updatedAt});
      const itemName = item.fabricType+" / "+item.color;
      rows.bOMItem.push({...office,bomId,category:"FABRIC",itemName,unitOfMeasure:"kg",consumptionPerPc:kg,
        wastageAllowancePct:0.05,calculatedRequirementQty:fabric,shortageQty:received?0:fabric,
        readinessStatus:received?"RECEIVED":"INDENTED",unitPrice:6,totalCost:round(fabric*6)});
      rows.bOMItem.push({...office,bomId,category:"LABEL_HANGTAG",itemName:"Care label",unitOfMeasure:"pcs",
        consumptionPerPc:1,wastageAllowancePct:0.02,calculatedRequirementQty:Math.round(qty*1.02),readinessStatus:"RECEIVED"});
      rows.materialRequisition.push({...link,bomId,id:requisitionId,requisitionNumber:ref+"-R",
        category:"FABRIC_DYEING_INDENT",status:received?"FULFILLED":"DRAFT",requestedByUserId:user,
        createdAt,updatedAt,targetDeliveryDate:stageDates[0]??shift(now,4),notes:"Demo fabric indent"});
      rows.requisitionItem.push({requisitionId,itemName,uom:"kg",requiredQty:fabric,orderedQty:received?fabric:0,
        receivedQty:received?fabric:0,unitPrice:6});
    }
    assert.equal(rows.orderTaSchedule.length,24);
    for (const [model,data] of Object.entries(rows)) {
      assert.equal((await tx[model].createMany({data})).count,data.length);
    }
  },{timeout:90000,isolationLevel:"Serializable"});
  console.log("Demo merchandising",Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,v.length])));
}
