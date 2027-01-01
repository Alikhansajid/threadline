import assert from "node:assert/strict";

// Direct fabric consumption, cutting, overhead, bank charge and markup in CostingForm order.
const rates = {
  "Rib crew tee": [0.79, 0.82, 0.16],
  "Zip hoodie": [1.68, 2.42, 0.72],
  "Pique polo": [1.03, 1.36, 0.28],
  "Lounge jogger": [1.35, 1.65, 0.42],
  "Relaxed overshirt": [1.72, 2.68, 0.36],
  "Performance tank": [0.68, 0.90, 0.15],
};
export async function demoCosting(db, organizationId) {
  assert.ok(organizationId);
  return db.$transaction(async tx=>{
    const orders=await tx.order.findMany({
      where:{organizationId,deletedAt:null,poNumber:{startsWith:"TL-DEMO-"},buyerName:{startsWith:"Demo / "}},
      select:{id:true,poNumber:true,createdAt:true,buyerName:true,lineItems:{where:{organizationId,deletedAt:null},
        select:{styleName:true,unitPrice:true,itemCode:true,totalQty:true,fabricType:true,fabricGsm:true,color:true}}},orderBy:{poNumber:"asc"},
    });
    assert.equal(orders.length,120);
    const existing=await tx.costingSheet.findMany({where:{organizationId,OR:[{sheetNumber:{startsWith:"TL-DEMO-COST-"}},
      {linkedOrderId:{in:orders.map(o=>o.id)}}]},select:{sheetNumber:true,linkedOrderId:true}});
    const data=[];
    for(let i=0;i<orders.length;i+=5){
      const o=orders[i], line=o.lineItems[0], sheetNumber=o.poNumber.replace("TL-DEMO-","TL-DEMO-COST-");
      assert.equal(o.poNumber,"TL-DEMO-"+String(i+1).padStart(3,"0"));
      assert.equal(o.lineItems.length,1);
      if(existing.some(s=>s.sheetNumber===sheetNumber||s.linkedOrderId===o.id))continue;
      const [directConsumptionValue,cmtCost,trim]=rates[line.styleName];
      const quantity=line.totalQty, garmentConsumptionMeters=directConsumptionValue*1.08;
      const targetMarginPct=(10+i%7)/100, testingCost=60/quantity,samplingCost=35/quantity,localLogistics=95;
      const totalCost=Number(line.unitPrice)/(1+targetMarginPct);
      const perPcsFabricCost=totalCost/(1.07*1.10*1.03)-cmtCost-trim-testingCost-samplingCost-localLogistics/quantity;
      const fabricRatePerMeter=perPcsFabricCost/garmentConsumptionMeters;
      assert.ok(quantity>0 && fabricRatePerMeter>0);
      const fobPriceUSD=totalCost*(1+targetMarginPct), seaFreightPerPcs=line.fabricGsm>250?0.42:0.22;
      const ldpPriceUSD=fobPriceUSD*1.12+seaFreightPerPcs;
      data.push({organizationId,sheetNumber,linkedOrderId:o.id,status:"CONVERTED",createdAt:o.createdAt,updatedAt:o.createdAt,
        customerName:o.buyerName,styleCode:line.itemCode,styleDescription:line.styleName,fabricType:line.fabricType,
        gsm:line.fabricGsm,color:line.color,quantity,sizeRange:"S–XL",costingMethod:"FABRIC_METER",consumptionEntryMode:"DIRECT",
        baseCurrency:"USD",targetCurrency:"USD",conversionRate:1,directConsumptionValue,garmentConsumptionMeters,
        totalOrderFabricMeters:quantity*garmentConsumptionMeters,perPcsFabricCost,fabricRatePerMeter,fabricPerKgRate:fabricRatePerMeter,
        cmtCost,testingCost,samplingCost,localLogistics,accessories:[{id:"1",item:"Labels and packaging",price:"0.12"},
          {id:"2",item:"Garment trims",price:(trim-0.12).toFixed(2)}],
        totalCost,netPriceUSD:totalCost,targetMarginPct,profitPct:targetMarginPct,profitPerPcsUSD:fobPriceUSD-totalCost,
        salePriceUSD:fobPriceUSD,fobPriceUSD,dutiesPct:0.12,seaFreightPerPcs,domesticTruckingPerPcs:0.14,ldpPriceUSD,
        ddpPriceUSD:ldpPriceUSD+0.14,notes:"Threadline demo • Estimated fabric rate based on "+o.poNumber+" FOB price."});
    }
    return tx.costingSheet.createMany({data});
  },{isolationLevel:"Serializable",timeout:45000});
}
