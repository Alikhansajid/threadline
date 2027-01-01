-- Empty disposable or new databases only. Never apply to an existing installation.
BEGIN;
-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "OrgRole" AS ENUM ('OWNER', 'PRODUCTION_DEPARTMENT', 'MARKETING_DEPARTMENT', 'BUYER');

-- CreateEnum
CREATE TYPE "PlanTier" AS ENUM ('PRO');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED');

-- CreateEnum
CREATE TYPE "InviteStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "TaMilestoneType" AS ENUM ('YARN_BOOKING', 'FABRIC_KNITTING_WEAVING', 'FABRIC_BOOKING', 'FABRIC_IN_HOUSE', 'LAB_DIP_SUBMISSION', 'PROTO_SAMPLE', 'TRIM_SOURCING', 'TRIMS_IN_HOUSE', 'FIT_SAMPLE', 'SIZE_SET', 'PP_MEETING', 'PP_APPROVAL', 'PLANNED_CUTTING_DATE', 'BULK_SEWING', 'SEWING_START', 'WASH_APPROVAL', 'FINISHING_START', 'PACKING_START', 'TOP_SAMPLE', 'FINAL_INSPECTION', 'SHIPMENT_BOOKING', 'EX_FACTORY_DATE', 'CUSTOM');

-- CreateEnum
CREATE TYPE "TaStatus" AS ENUM ('ON_TRACK', 'AT_RISK', 'DELAYED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "SampleType" AS ENUM ('DEVELOPMENT_SAMPLE', 'PROTO', 'FIT', 'SIZE_SET', 'PP_SAMPLE', 'TOP', 'SHIPPING_SAMPLE', 'SALESMAN', 'PHOTO', 'WASH_SAMPLE', 'LAB_DIP', 'STRIKE_OFF', 'TRIM_APPROVAL', 'CUSTOM');

-- CreateEnum
CREATE TYPE "SampleStatus" AS ENUM ('DRAFT', 'REQUESTED', 'IN_DEVELOPMENT', 'INTERNAL_REVIEW', 'REVISION_INTERNAL', 'READY_FOR_DISPATCH', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'UNDER_BUYER_REVIEW', 'BUYER_REVIEW', 'APPROVED', 'APPROVED_WITH_COMMENTS', 'REJECTED', 'REJECTED_RESUBMIT', 'REVISION_REQUIRED', 'CANCELLED', 'SUPERSEDED', 'PRODUCTION_RELEASED', 'ON_HOLD');

-- CreateEnum
CREATE TYPE "InquiryStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'AWAITING_APPROVAL', 'CHANGES_REQUESTED', 'APPROVED', 'SENT_TO_BUYER', 'BUYER_CHANGE_REQUESTED', 'ACCEPTED', 'REJECTED', 'CLOSED', 'CANCELLED', 'OPEN', 'QUOTED', 'DECLINED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "QuotationStatus" AS ENUM ('DRAFT', 'SENT_TO_BUYER', 'NEGOTIATING', 'ACCEPTED', 'REVISED', 'REJECTED', 'EXPIRED', 'CONVERTED_TO_ORDER');

-- CreateEnum
CREATE TYPE "Incoterm" AS ENUM ('FOB', 'CIF', 'EXW', 'CFR', 'DDP', 'LDP');

-- CreateEnum
CREATE TYPE "MaterialCategory" AS ENUM ('FABRIC', 'YARN', 'TRIMS_ACCESSORIES', 'PACKAGING', 'LABEL_HANGTAG');

-- CreateEnum
CREATE TYPE "RequisitionCategory" AS ENUM ('YARN_INDENT', 'FABRIC_DYEING_INDENT', 'ACCESSORIES_TRIMS_INDENT', 'PACKAGING_INDENT');

-- CreateEnum
CREATE TYPE "RequisitionStatus" AS ENUM ('DRAFT', 'SUBMITTED_TO_PURCHASE', 'APPROVED', 'PO_ISSUED', 'PARTIALLY_RECEIVED', 'FULFILLED');

-- CreateEnum
CREATE TYPE "PackingType" AS ENUM ('SOLID_SIZE_SOLID_COLOR', 'RATIO_ASSORTED');

-- CreateEnum
CREATE TYPE "PackageStatus" AS ENUM ('DRAFT', 'VALIDATED', 'DOCUMENTS_GENERATED', 'DISPATCHED');

-- CreateEnum
CREATE TYPE "OfficeTitle" AS ENUM ('MANAGING_DIRECTOR', 'MARKETING_HEAD', 'MERCHANDISING_MANAGER', 'SENIOR_MERCHANDISER', 'MERCHANDISER', 'ASSISTANT');

-- CreateEnum
CREATE TYPE "WorkAccess" AS ENUM ('VIEW', 'COVER', 'ASSIST');

-- CreateEnum
CREATE TYPE "InspectionState" AS ENUM ('PENDING', 'HOLD', 'PASSED', 'RELEASED');

-- CreateTable
CREATE TABLE "Organization" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT,
    "productType" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "invoicePrefix" TEXT,
    "invoiceSequence" INTEGER NOT NULL DEFAULT 1,
    "bankBeneficiaryName" TEXT,
    "bankName" TEXT,
    "bankAccountNo" TEXT,
    "bankSwift" TEXT,
    "bankIban" TEXT,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT,
    "firstName" TEXT,
    "lastName" TEXT,
    "imageUrl" TEXT,
    "emailVerified" TIMESTAMP(3),
    "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationToken" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailVerificationToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailVerificationToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BuyerProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "firstName" TEXT,
    "lastName" TEXT,
    "companyName" TEXT,
    "country" TEXT,
    "location" TEXT,
    "phone" TEXT,
    "businessType" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BuyerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderBuyerAccess" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "buyerUserId" TEXT NOT NULL,
    "buyerEmail" TEXT NOT NULL,
    "grantedByUserId" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "acceptedAt" TIMESTAMP(3),
    "declinedAt" TIMESTAMP(3),

    CONSTRAINT "OrderBuyerAccess_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrgMembership" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "role" "OrgRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "OrgMembership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StageTemplate" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "color" TEXT NOT NULL DEFAULT '#2563EB',
    "defaultSequence" INTEGER NOT NULL,
    "isSystemDefault" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StageTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderStage" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "color" TEXT NOT NULL DEFAULT '#2563EB',
    "sequence" INTEGER NOT NULL,
    "isFinal" BOOLEAN NOT NULL DEFAULT false,
    "isCustom" BOOLEAN NOT NULL DEFAULT false,
    "stageTemplateId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrderStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdByUserId" TEXT,
    "buyerName" TEXT NOT NULL,
    "buyerRepresentative" TEXT,
    "poNumber" TEXT,
    "proformaInvoiceNo" TEXT,
    "paymentTerms" TEXT,
    "incoterms" TEXT,
    "portOfLoading" TEXT,
    "deadline" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "buyerViewCount" INTEGER NOT NULL DEFAULT 0,
    "lastBuyerViewAt" TIMESTAMP(3),
    "brand" TEXT,
    "department" TEXT,
    "season" TEXT,
    "productCategory" TEXT,
    "orderStatus" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "holdReason" TEXT,
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "merchandiserUserId" TEXT,
    "productionReadinessPct" DOUBLE PRECISION DEFAULT 0,
    "totalCbm" DOUBLE PRECISION DEFAULT 0,
    "cartonsCount" INTEGER DEFAULT 0,
    "shipmentReadinessPct" DOUBLE PRECISION DEFAULT 0,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderLineItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "itemCode" TEXT NOT NULL,
    "styleName" TEXT NOT NULL,
    "fabricType" TEXT,
    "fabricGsm" INTEGER,
    "color" TEXT,
    "printDetails" TEXT,
    "unitPrice" DOUBLE PRECISION,
    "sizeBreakdown" JSONB NOT NULL,
    "totalQty" INTEGER NOT NULL,
    "defectRate" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "OrderLineItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StageProgressLog" (
    "id" TEXT NOT NULL,
    "orderLineItemId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "orderStageId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "loggedByUserId" TEXT NOT NULL,
    "loggedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "operatorUnit" TEXT,
    "defectRate" DOUBLE PRECISION,
    "stageStatus" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StageProgressLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderDocument" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "r2Key" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrderDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FabricInventoryItem" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "fabricType" TEXT NOT NULL,
    "gsm" INTEGER,
    "color" TEXT,
    "quantityMeters" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "FabricInventoryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "YarnInventoryItem" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "yarnCount" TEXT NOT NULL,
    "composition" TEXT NOT NULL,
    "color" TEXT,
    "lotNumber" TEXT,
    "supplier" TEXT,
    "pricePerBag" DOUBLE PRECISION,
    "quantityKg" DOUBLE PRECISION NOT NULL,
    "reorderLevelKg" DOUBLE PRECISION NOT NULL DEFAULT 50,
    "notes" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "YarnInventoryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "lemonSqueezyCustomerId" TEXT,
    "lemonSqueezySubscriptionId" TEXT,
    "lemonSqueezyOrderId" TEXT,
    "lemonSqueezyVariantId" TEXT,
    "plan" "PlanTier" NOT NULL DEFAULT 'PRO',
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'TRIALING',
    "trialEndsAt" TIMESTAMP(3),
    "currentPeriodEnd" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationLog" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "orderId" TEXT,
    "buyerInviteId" TEXT,
    "channel" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "subject" TEXT,
    "success" BOOLEAN NOT NULL,
    "errorMessage" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamInvite" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "orderId" TEXT,
    "invitedEmail" TEXT NOT NULL,
    "invitedByUserId" TEXT NOT NULL,
    "role" "OrgRole" NOT NULL DEFAULT 'PRODUCTION_DEPARTMENT',
    "status" "InviteStatus" NOT NULL DEFAULT 'PENDING',
    "tokenHash" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "declinedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamInvite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceRecord" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "buyerName" TEXT NOT NULL,
    "buyerEmail" TEXT,
    "poNumber" TEXT,
    "orderId" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "deliveryTerms" TEXT,
    "portOfLoading" TEXT,
    "lineItems" JSONB NOT NULL,
    "subtotal" DOUBLE PRECISION NOT NULL,
    "discount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tax" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "total" DOUBLE PRECISION NOT NULL,
    "notes" TEXT,
    "paymentTerms" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "dueDate" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvoiceRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CostingSheet" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "sheetNumber" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "styleCode" TEXT,
    "styleDescription" TEXT NOT NULL,
    "fabricType" TEXT NOT NULL,
    "gsm" INTEGER,
    "color" TEXT,
    "quantity" INTEGER NOT NULL,
    "quantityBuffer" DOUBLE PRECISION NOT NULL DEFAULT 0.05,
    "sizeRange" TEXT,
    "moq" TEXT,
    "category" TEXT,
    "embellishment" TEXT,
    "washType" TEXT,
    "yarnComponents" JSONB NOT NULL DEFAULT '[]',
    "bagWeightKg" DOUBLE PRECISION NOT NULL DEFAULT 45.36,
    "perKgKnittingRate" DOUBLE PRECISION NOT NULL DEFAULT 35,
    "knittingWastage" DOUBLE PRECISION NOT NULL DEFAULT 0.025,
    "perKgDyeingRate" DOUBLE PRECISION NOT NULL DEFAULT 230,
    "dyeingWastage" DOUBLE PRECISION NOT NULL DEFAULT 0.07,
    "perKgAOP" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "aopWastage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "mainBodyComponents" JSONB NOT NULL DEFAULT '[]',
    "mainBodyWastage" DOUBLE PRECISION NOT NULL DEFAULT 0.08,
    "hasRib" BOOLEAN NOT NULL DEFAULT false,
    "ribFabricName" TEXT,
    "ribGsm" INTEGER,
    "ribYarnComponents" JSONB NOT NULL DEFAULT '[]',
    "ribKnittingRate" DOUBLE PRECISION NOT NULL DEFAULT 40,
    "ribKnittingWastage" DOUBLE PRECISION NOT NULL DEFAULT 0.025,
    "ribDyeingRate" DOUBLE PRECISION NOT NULL DEFAULT 450,
    "ribDyeingWastage" DOUBLE PRECISION NOT NULL DEFAULT 0.07,
    "ribAOP" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ribComponents" JSONB NOT NULL DEFAULT '[]',
    "ribWastage" DOUBLE PRECISION NOT NULL DEFAULT 0.08,
    "jerseyTrimGrams" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "cmtCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "printCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "embellishmentCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "testingCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "samplingCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "washCostPerKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "washType2" TEXT,
    "localLogistics" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "miscCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "excessCuttingPct" DOUBLE PRECISION NOT NULL DEFAULT 0.07,
    "overheadsPct" DOUBLE PRECISION NOT NULL DEFAULT 0.10,
    "bankChargesPct" DOUBLE PRECISION NOT NULL DEFAULT 0.03,
    "baseCurrency" TEXT NOT NULL DEFAULT 'USD',
    "targetCurrency" TEXT NOT NULL DEFAULT 'PKR',
    "conversionRate" DOUBLE PRECISION NOT NULL DEFAULT 280,
    "targetMarginPct" DOUBLE PRECISION NOT NULL DEFAULT 0.10,
    "dutiesPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "seaFreightPerPcs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "domesticTruckingPerPcs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ddpTarget" DOUBLE PRECISION,
    "accessories" JSONB NOT NULL DEFAULT '[]',
    "fabricPerKgRate" DOUBLE PRECISION,
    "costingMethod" TEXT NOT NULL DEFAULT 'YARN',
    "fabricUnit" TEXT DEFAULT 'METER',
    "fabricRatePerMeter" DOUBLE PRECISION,
    "fabricWidthInches" DOUBLE PRECISION DEFAULT 58,
    "consumptionEntryMode" TEXT DEFAULT 'CALCULATED',
    "garmentConsumptionMeters" DOUBLE PRECISION,
    "directConsumptionValue" DOUBLE PRECISION,
    "totalOrderFabricMeters" DOUBLE PRECISION,
    "hasTrimFabric" BOOLEAN NOT NULL DEFAULT false,
    "trimFabricRatePerMeter" DOUBLE PRECISION,
    "trimFabricWidthInches" DOUBLE PRECISION,
    "trimGarmentConsumptionMeters" DOUBLE PRECISION,
    "perPcsFabricCost" DOUBLE PRECISION,
    "totalCost" DOUBLE PRECISION,
    "netPriceUSD" DOUBLE PRECISION,
    "salePriceUSD" DOUBLE PRECISION,
    "profitPerPcsUSD" DOUBLE PRECISION,
    "profitPct" DOUBLE PRECISION,
    "fobPriceUSD" DOUBLE PRECISION,
    "ldpPriceUSD" DOUBLE PRECISION,
    "ddpPriceUSD" DOUBLE PRECISION,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "notes" TEXT,
    "linkedOrderId" TEXT,
    "invoiceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "inquiryId" TEXT,

    CONSTRAINT "CostingSheet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT,
    "userEmail" TEXT,
    "module" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "previousState" JSONB,
    "newState" JSONB,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaTemplate" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "productCategory" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaTemplateMilestone" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "milestoneType" "TaMilestoneType" NOT NULL,
    "name" TEXT NOT NULL,
    "daysOffsetFromTarget" INTEGER NOT NULL,
    "prerequisiteType" "TaMilestoneType",
    "leadTimeDays" INTEGER NOT NULL DEFAULT 0,
    "isMandatory" BOOLEAN NOT NULL DEFAULT true,
    "responsibleRole" TEXT,
    "isCriticalPath" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "TaTemplateMilestone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderTaSchedule" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "templateId" TEXT,
    "targetExFactoryDate" TIMESTAMP(3) NOT NULL,
    "targetPcd" TIMESTAMP(3),
    "overallStatus" "TaStatus" NOT NULL DEFAULT 'ON_TRACK',
    "workingDaysConfig" JSONB DEFAULT '{"workDays":[1,2,3,4,5,6],"holiday":0}',
    "lastRecalculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrderTaSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MilestoneExecution" (
    "id" TEXT NOT NULL,
    "scheduleId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "milestoneType" "TaMilestoneType" NOT NULL,
    "name" TEXT NOT NULL,
    "plannedDate" TIMESTAMP(3) NOT NULL,
    "revisedDate" TIMESTAMP(3),
    "actualDate" TIMESTAMP(3),
    "daysOffset" INTEGER NOT NULL,
    "prerequisiteType" "TaMilestoneType",
    "varianceDays" INTEGER NOT NULL DEFAULT 0,
    "status" "TaStatus" NOT NULL DEFAULT 'ON_TRACK',
    "notes" TEXT,
    "completedByUserId" TEXT,
    "responsibleUserId" TEXT,
    "responsibleDepartment" TEXT,
    "blockerReason" TEXT,
    "isBlocked" BOOLEAN NOT NULL DEFAULT false,
    "isCriticalPath" BOOLEAN NOT NULL DEFAULT false,
    "dependencyExecutionId" TEXT,
    "historyLogs" JSONB DEFAULT '[]',
    "workingDaysOffset" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MilestoneExecution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SampleRequest" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "orderId" TEXT,
    "inquiryId" TEXT,
    "sampleNumber" TEXT,
    "styleCode" TEXT NOT NULL,
    "styleName" TEXT NOT NULL,
    "sampleType" "SampleType" NOT NULL,
    "customType" TEXT,
    "currentRevision" INTEGER NOT NULL DEFAULT 1,
    "status" "SampleStatus" NOT NULL DEFAULT 'REQUESTED',
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "isHold" BOOLEAN NOT NULL DEFAULT false,
    "holdReason" TEXT,
    "isProductionGate" BOOLEAN NOT NULL DEFAULT false,
    "isProductionReleased" BOOLEAN NOT NULL DEFAULT false,
    "productionReleasedAt" TIMESTAMP(3),
    "productionReleasedByUserId" TEXT,
    "sampleCostUSD" DOUBLE PRECISION DEFAULT 0,
    "targetDate" TIMESTAMP(3),
    "dispatchDeadline" TIMESTAMP(3),
    "approvalDeadline" TIMESTAMP(3),
    "assignedUserId" TEXT,
    "responsibleDepartment" TEXT DEFAULT 'Sampling',
    "buyerName" TEXT,
    "buyerEmail" TEXT,
    "season" TEXT,
    "colorway" TEXT,
    "size" TEXT,
    "notes" TEXT,
    "buyerFeedback" TEXT,
    "merchandiserNotes" TEXT,
    "measurementSpecs" JSONB DEFAULT '[]',
    "measurementVersion" TEXT DEFAULT 'V1',
    "sampleImages" JSONB DEFAULT '[]',
    "internalReviewChecklist" JSONB DEFAULT '{}',
    "buyerChangeRequests" JSONB DEFAULT '[]',
    "requestsTasks" JSONB DEFAULT '[]',
    "commentsThread" JSONB DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SampleRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SampleRevision" (
    "id" TEXT NOT NULL,
    "sampleRequestId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "revisionNumber" INTEGER NOT NULL,
    "status" "SampleStatus" NOT NULL DEFAULT 'REQUESTED',
    "techPackUrl" TEXT,
    "specDetails" JSONB,
    "revisionReasonCategory" TEXT,
    "revisionReasonText" TEXT,
    "requestedChangesSummary" TEXT,
    "developmentNotes" TEXT,
    "internalReviewChecklist" JSONB DEFAULT '{}',
    "measurementSpecs" JSONB DEFAULT '[]',
    "sampleImages" JSONB DEFAULT '[]',
    "sampleAttachments" JSONB DEFAULT '[]',
    "internalCost" DOUBLE PRECISION DEFAULT 0,
    "courierCarrier" TEXT,
    "courierAwb" TEXT,
    "trackingStatus" TEXT DEFAULT 'NOT_DISPATCHED',
    "dispatchedAt" TIMESTAMP(3),
    "expectedDeliveryAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "deliveryRecipient" TEXT,
    "proofOfDeliveryUrl" TEXT,
    "feedbackComments" TEXT,
    "rejectionReasons" JSONB,
    "rejectionTags" TEXT[],
    "rejectionAttachments" TEXT[],
    "reviewedAt" TIMESTAMP(3),
    "reviewedByEmail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SampleRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Inquiry" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "inquiryNumber" TEXT NOT NULL,
    "buyerName" TEXT NOT NULL,
    "buyerEmail" TEXT NOT NULL,
    "styleCode" TEXT,
    "styleDescription" TEXT,
    "garmentCategory" TEXT,
    "targetDeliveryDate" TIMESTAMP(3),
    "notes" TEXT,
    "status" "InquiryStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "title" TEXT,
    "referenceNumber" TEXT,
    "inquiryType" TEXT,
    "productCategory" TEXT,
    "targetTotalQty" INTEGER,
    "requiredExFactoryDate" TIMESTAMP(3),
    "destinationCountry" TEXT,
    "destinationPort" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "incoterm" "Incoterm",
    "paymentTerms" TEXT,
    "technicalSpecs" JSONB,
    "commercialRequirements" JSONB,
    "buyerUserId" TEXT,
    "buyerProfileId" TEXT,
    "assignedUserId" TEXT,
    "assignedAt" TIMESTAMP(3),
    "assignedByUserId" TEXT,
    "submittedAt" TIMESTAMP(3),
    "ownerApprovedAt" TIMESTAMP(3),
    "ownerApprovedByUserId" TEXT,
    "buyerRespondedAt" TIMESTAMP(3),
    "convertedOrderId" TEXT,

    CONSTRAINT "Inquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InquiryRecipient" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "supplierOrgId" TEXT NOT NULL,
    "assignedUserId" TEXT,
    "assignedAt" TIMESTAMP(3),
    "assignedByUserId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "declineReason" TEXT,
    "declineNotes" TEXT,
    "viewedAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3),
    "ownerApprovedAt" TIMESTAMP(3),
    "ownerApprovedByUserId" TEXT,
    "internalNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InquiryRecipient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InquirySupplierResponse" (
    "id" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "supplierOrgId" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "quotedPrice" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "moq" INTEGER,
    "leadTimeDays" INTEGER,
    "sampleLeadTimeDays" INTEGER,
    "paymentTerms" TEXT,
    "deliveryTerms" TEXT,
    "validityDays" INTEGER DEFAULT 30,
    "validUntil" TIMESTAMP(3),
    "supplierNotes" TEXT,
    "changeRequestNotes" TEXT,
    "styleQuotes" JSONB,
    "internalCosting" JSONB,
    "attachments" JSONB,
    "submittedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "approvedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InquirySupplierResponse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InquiryStyle" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "buyerStyleCode" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "productCategory" TEXT,
    "garmentDescription" TEXT,
    "fabricComposition" TEXT,
    "fabricType" TEXT,
    "gsm" INTEGER,
    "color" TEXT,
    "colorReferences" TEXT,
    "sizeRange" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "targetPrice" DOUBLE PRECISION,
    "requestedMoq" INTEGER,
    "sizeBreakdown" JSONB,
    "colorBreakdown" JSONB,
    "packagingRequirements" TEXT,
    "labelRequirements" TEXT,
    "specialInstructions" TEXT,
    "technicalSpecs" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InquiryStyle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InquiryAttachment" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "r2Key" TEXT NOT NULL,
    "uploadedByUserId" TEXT NOT NULL,
    "visibility" TEXT NOT NULL DEFAULT 'BUYER_VISIBLE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InquiryAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InquiryComment" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "recipientId" TEXT,
    "authorUserId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "authorRole" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isInternal" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InquiryComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InquiryApprovalSnapshot" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "quotationNumber" TEXT NOT NULL,
    "quotationVersion" INTEGER NOT NULL,
    "approvedPrice" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "approvedQuantities" JSONB,
    "approvedDeliveryTerms" TEXT,
    "approvedDocuments" JSONB,
    "ownerNotes" TEXT,
    "approvedByUserId" TEXT NOT NULL,
    "approvedByName" TEXT NOT NULL,
    "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InquiryApprovalSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InquiryActivityEvent" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "recipientId" TEXT,
    "action" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorName" TEXT,
    "actorRole" TEXT,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InquiryActivityEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Quotation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "inquiryId" TEXT,
    "quotationNumber" TEXT NOT NULL,
    "costingSheetId" TEXT,
    "incoterm" "Incoterm" NOT NULL DEFAULT 'FOB',
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "validUntil" TIMESTAMP(3) NOT NULL,
    "status" "QuotationStatus" NOT NULL DEFAULT 'DRAFT',
    "convertedOrderId" TEXT,
    "activeRevisionNumber" INTEGER NOT NULL DEFAULT 1,
    "buyerName" TEXT,
    "buyerEmail" TEXT,
    "season" TEXT,
    "styleCode" TEXT,
    "styleDescription" TEXT,
    "targetExFactoryDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Quotation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationRevision" (
    "id" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "revisionNumber" INTEGER NOT NULL,
    "incoterm" "Incoterm" NOT NULL DEFAULT 'FOB',
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "baseCostingSummary" JSONB,
    "marginAdjustments" JSONB,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuotationRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationSlab" (
    "id" TEXT NOT NULL,
    "quotationRevisionId" TEXT NOT NULL,
    "minQuantity" INTEGER NOT NULL,
    "maxQuantity" INTEGER,
    "unitPriceUSD" DOUBLE PRECISION NOT NULL,
    "marginPct" DOUBLE PRECISION NOT NULL,
    "fobPrice" DOUBLE PRECISION,
    "cifPrice" DOUBLE PRECISION,
    "ddpPrice" DOUBLE PRECISION,
    "ldpPrice" DOUBLE PRECISION,

    CONSTRAINT "QuotationSlab_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StyleBOM" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "orderId" TEXT,
    "styleCode" TEXT NOT NULL,
    "styleName" TEXT NOT NULL,
    "totalOrderPcs" INTEGER NOT NULL,
    "totalCalculatedFabricKg" DOUBLE PRECISION,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StyleBOM_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BOMItem" (
    "id" TEXT NOT NULL,
    "bomId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "category" "MaterialCategory" NOT NULL,
    "itemName" TEXT NOT NULL,
    "specification" TEXT,
    "unitOfMeasure" TEXT NOT NULL,
    "consumptionPerPc" DOUBLE PRECISION NOT NULL,
    "wastageAllowancePct" DOUBLE PRECISION NOT NULL DEFAULT 0.05,
    "calculatedRequirementQty" DOUBLE PRECISION NOT NULL,
    "supplierName" TEXT,
    "availableStockQty" DOUBLE PRECISION DEFAULT 0,
    "reservedStockQty" DOUBLE PRECISION DEFAULT 0,
    "shortageQty" DOUBLE PRECISION DEFAULT 0,
    "readinessStatus" TEXT NOT NULL DEFAULT 'REQUIRED',
    "unitPrice" DOUBLE PRECISION,
    "totalCost" DOUBLE PRECISION,

    CONSTRAINT "BOMItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaterialRequisition" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "bomId" TEXT,
    "orderId" TEXT,
    "requisitionNumber" TEXT NOT NULL,
    "category" "RequisitionCategory" NOT NULL,
    "status" "RequisitionStatus" NOT NULL DEFAULT 'DRAFT',
    "requestedByUserId" TEXT,
    "targetDeliveryDate" TIMESTAMP(3),
    "notes" TEXT,
    "productionReadinessImpact" DOUBLE PRECISION DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MaterialRequisition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequisitionItem" (
    "id" TEXT NOT NULL,
    "requisitionId" TEXT NOT NULL,
    "itemName" TEXT NOT NULL,
    "specification" TEXT,
    "uom" TEXT NOT NULL,
    "requiredQty" DOUBLE PRECISION NOT NULL,
    "orderedQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "receivedQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "unitPrice" DOUBLE PRECISION,
    "notes" TEXT,

    CONSTRAINT "RequisitionItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PackingList" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "orderId" TEXT,
    "manualPoNumber" TEXT,
    "manualBuyerName" TEXT,
    "packingListNumber" TEXT NOT NULL,
    "invoiceNumber" TEXT,
    "packingType" "PackingType" NOT NULL DEFAULT 'SOLID_SIZE_SOLID_COLOR',
    "containerNumber" TEXT,
    "sealNumber" TEXT,
    "vesselFlightNo" TEXT,
    "billOfLadingNo" TEXT,
    "portOfLoading" TEXT,
    "portOfDischarge" TEXT,
    "shipper" TEXT,
    "consignee" TEXT,
    "destination" TEXT,
    "marksAndNumbers" TEXT,
    "packingDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "finalisedAt" TIMESTAMP(3),
    "totalCartons" INTEGER NOT NULL DEFAULT 0,
    "totalPcsPacked" INTEGER NOT NULL DEFAULT 0,
    "totalGrossWeightKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalNetWeightKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalCbm" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "orderedVsPackedVariance" INTEGER NOT NULL DEFAULT 0,
    "isValidated" BOOLEAN NOT NULL DEFAULT false,
    "validatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PackingList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CartonItem" (
    "id" TEXT NOT NULL,
    "packingListId" TEXT NOT NULL,
    "cartonRange" TEXT,
    "cartonNumberStart" INTEGER,
    "cartonNumberEnd" INTEGER,
    "totalCartonCount" INTEGER NOT NULL,
    "styleCode" TEXT NOT NULL,
    "description" TEXT,
    "color" TEXT,
    "size" TEXT,
    "sizeRatio" TEXT,
    "sizeRatioBreakdown" JSONB,
    "pcsPerCarton" INTEGER NOT NULL,
    "totalPcsInSlab" INTEGER NOT NULL,
    "grossWeightPerCartonKg" DOUBLE PRECISION NOT NULL,
    "netWeightPerCartonKg" DOUBLE PRECISION NOT NULL,
    "lengthCm" DOUBLE PRECISION NOT NULL,
    "widthCm" DOUBLE PRECISION NOT NULL,
    "heightCm" DOUBLE PRECISION NOT NULL,
    "calculatedCbm" DOUBLE PRECISION NOT NULL,
    "cbmPerCarton" DOUBLE PRECISION,
    "packedPcs" INTEGER,
    "ratioDetails" JSONB,

    CONSTRAINT "CartonItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExportDocumentPackage" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "packingListId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "packageNumber" TEXT NOT NULL,
    "commercialInvoiceNo" TEXT NOT NULL,
    "billOfLadingNo" TEXT,
    "certificateOfOriginNo" TEXT,
    "customsDocNo" TEXT,
    "status" "PackageStatus" NOT NULL DEFAULT 'DRAFT',
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExportDocumentPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalFactory" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "factoryName" TEXT NOT NULL,
    "contactPerson" TEXT,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "location" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExternalFactory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalOrder" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "externalFactoryId" TEXT NOT NULL,
    "poNumber" TEXT,
    "styleDescription" TEXT NOT NULL,
    "totalQty" INTEGER NOT NULL,
    "unitPrice" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "deadline" TIMESTAMP(3),
    "paymentTerms" TEXT,
    "incoterm" TEXT,
    "portalUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExternalOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalOrderTracking" (
    "id" TEXT NOT NULL,
    "externalOrderId" TEXT NOT NULL,
    "stageName" TEXT NOT NULL,
    "unitsCompleted" INTEGER,
    "loggedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "notes" TEXT,

    CONSTRAINT "ExternalOrderTracking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderVisibilityRule" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "role" "OrgRole" NOT NULL,
    "showBuyerName" BOOLEAN NOT NULL DEFAULT true,
    "showUnitPrice" BOOLEAN NOT NULL DEFAULT false,
    "showTotalValue" BOOLEAN NOT NULL DEFAULT false,
    "showCosting" BOOLEAN NOT NULL DEFAULT false,
    "showDeadline" BOOLEAN NOT NULL DEFAULT true,
    "visibleStageIds" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrderVisibilityRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OfficePosition" (
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" "OfficeTitle" NOT NULL,

    CONSTRAINT "OfficePosition_pkey" PRIMARY KEY ("userId","organizationId")
);

-- CreateTable
CREATE TABLE "OfficeTeam" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "OfficeTeam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamSeat" (
    "organizationId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "leads" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "TeamSeat_pkey" PRIMARY KEY ("teamId","userId")
);

-- CreateTable
CREATE TABLE "TeamAllocation" (
    "orderId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,

    CONSTRAINT "TeamAllocation_pkey" PRIMARY KEY ("orderId")
);

-- CreateTable
CREATE TABLE "WorkGrant" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "issuerId" TEXT NOT NULL,
    "kind" "WorkAccess" NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkGrant_window" CHECK ("endsAt" IS NULL OR "endsAt" > "startsAt"),
    CONSTRAINT "WorkGrant_cover_end" CHECK ("kind" <> 'COVER' OR "endsAt" IS NOT NULL),
    CONSTRAINT "WorkGrant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FloorAssignment" (
    "organizationId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "showBuyer" BOOLEAN NOT NULL DEFAULT false,
    "showPo" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "FloorAssignment_pkey" PRIMARY KEY ("orderId","userId")
);

-- CreateTable
CREATE TABLE "SupplierReporter" (
    "organizationId" TEXT NOT NULL,
    "externalOrderId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "SupplierReporter_pkey" PRIMARY KEY ("externalOrderId")
);

-- CreateTable
CREATE TABLE "ShipmentPlan" (
    "orderId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "packingListId" TEXT NOT NULL,
    "inspectorId" TEXT NOT NULL,
    "coordinatorId" TEXT NOT NULL,
    "state" "InspectionState" NOT NULL DEFAULT 'PENDING',
    "finding" TEXT,
    "documentRef" TEXT,
    "revision" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ShipmentPlan_pkey" PRIMARY KEY ("orderId")
);

-- CreateTable
CREATE TABLE "Dispatch" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "pieces" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "shippedOn" DATE NOT NULL,
    "recordedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Dispatch_pieces_positive" CHECK ("pieces" > 0),
    CONSTRAINT "Dispatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InquiryDesk" (
    "inquiryId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,

    CONSTRAINT "InquiryDesk_pkey" PRIMARY KEY ("inquiryId","organizationId")
);

-- CreateTable
CREATE TABLE "CommercialOwner" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "costingSheetId" TEXT,
    "quotationId" TEXT,
    "invoiceRecordId" TEXT,
    "packingListId" TEXT,

    CONSTRAINT "CommercialOwner_one_record" CHECK (
      num_nonnulls("costingSheetId", "quotationId", "invoiceRecordId", "packingListId") = 1
    ),
    CONSTRAINT "CommercialOwner_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Account_userId_idx" ON "Account"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON "Account"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_token_key" ON "VerificationToken"("token");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_identifier_token_key" ON "VerificationToken"("identifier", "token");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailVerificationToken_tokenHash_key" ON "EmailVerificationToken"("tokenHash");

-- CreateIndex
CREATE INDEX "EmailVerificationToken_userId_idx" ON "EmailVerificationToken"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "BuyerProfile_userId_key" ON "BuyerProfile"("userId");

-- CreateIndex
CREATE INDEX "OrderBuyerAccess_buyerUserId_idx" ON "OrderBuyerAccess"("buyerUserId");

-- CreateIndex
CREATE INDEX "OrderBuyerAccess_buyerEmail_idx" ON "OrderBuyerAccess"("buyerEmail");

-- CreateIndex
CREATE INDEX "OrderBuyerAccess_organizationId_idx" ON "OrderBuyerAccess"("organizationId");

-- CreateIndex
CREATE INDEX "OrderBuyerAccess_orderId_idx" ON "OrderBuyerAccess"("orderId");

-- CreateIndex
CREATE INDEX "OrderBuyerAccess_status_idx" ON "OrderBuyerAccess"("status");

-- CreateIndex
CREATE UNIQUE INDEX "OrderBuyerAccess_orderId_buyerUserId_key" ON "OrderBuyerAccess"("orderId", "buyerUserId");

-- CreateIndex
CREATE INDEX "OrgMembership_organizationId_idx" ON "OrgMembership"("organizationId");

-- CreateIndex
CREATE INDEX "OrgMembership_userId_idx" ON "OrgMembership"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "OrgMembership_userId_organizationId_key" ON "OrgMembership"("userId", "organizationId");

-- CreateIndex
CREATE INDEX "StageTemplate_organizationId_idx" ON "StageTemplate"("organizationId");

-- CreateIndex
CREATE INDEX "StageTemplate_organizationId_defaultSequence_idx" ON "StageTemplate"("organizationId", "defaultSequence");

-- CreateIndex
CREATE INDEX "OrderStage_orderId_idx" ON "OrderStage"("orderId");

-- CreateIndex
CREATE INDEX "OrderStage_organizationId_idx" ON "OrderStage"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "OrderStage_orderId_sequence_key" ON "OrderStage"("orderId", "sequence");

-- CreateIndex
CREATE INDEX "Order_organizationId_idx" ON "Order"("organizationId");

-- CreateIndex
CREATE INDEX "Order_merchandiserUserId_idx" ON "Order"("merchandiserUserId");

-- CreateIndex
CREATE INDEX "Order_orderStatus_idx" ON "Order"("orderStatus");

-- CreateIndex
CREATE INDEX "Order_priority_idx" ON "Order"("priority");

-- CreateIndex
CREATE UNIQUE INDEX "Order_id_organizationId_key" ON "Order"("id", "organizationId");

-- CreateIndex
CREATE INDEX "OrderLineItem_orderId_idx" ON "OrderLineItem"("orderId");

-- CreateIndex
CREATE INDEX "OrderLineItem_organizationId_idx" ON "OrderLineItem"("organizationId");

-- CreateIndex
CREATE INDEX "StageProgressLog_orderLineItemId_idx" ON "StageProgressLog"("orderLineItemId");

-- CreateIndex
CREATE INDEX "StageProgressLog_organizationId_idx" ON "StageProgressLog"("organizationId");

-- CreateIndex
CREATE INDEX "StageProgressLog_orderStageId_idx" ON "StageProgressLog"("orderStageId");

-- CreateIndex
CREATE INDEX "OrderDocument_orderId_idx" ON "OrderDocument"("orderId");

-- CreateIndex
CREATE INDEX "OrderDocument_organizationId_idx" ON "OrderDocument"("organizationId");

-- CreateIndex
CREATE INDEX "FabricInventoryItem_organizationId_idx" ON "FabricInventoryItem"("organizationId");

-- CreateIndex
CREATE INDEX "YarnInventoryItem_organizationId_idx" ON "YarnInventoryItem"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_organizationId_key" ON "Subscription"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_lemonSqueezySubscriptionId_key" ON "Subscription"("lemonSqueezySubscriptionId");

-- CreateIndex
CREATE INDEX "NotificationLog_organizationId_idx" ON "NotificationLog"("organizationId");

-- CreateIndex
CREATE INDEX "NotificationLog_orderId_idx" ON "NotificationLog"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamInvite_tokenHash_key" ON "TeamInvite"("tokenHash");

-- CreateIndex
CREATE INDEX "TeamInvite_organizationId_idx" ON "TeamInvite"("organizationId");

-- CreateIndex
CREATE INDEX "TeamInvite_invitedEmail_idx" ON "TeamInvite"("invitedEmail");

-- CreateIndex
CREATE INDEX "TeamInvite_invitedEmail_status_idx" ON "TeamInvite"("invitedEmail", "status");

-- CreateIndex
CREATE INDEX "InvoiceRecord_organizationId_idx" ON "InvoiceRecord"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "InvoiceRecord_id_organizationId_key" ON "InvoiceRecord"("id", "organizationId");

-- CreateIndex
CREATE INDEX "CostingSheet_organizationId_idx" ON "CostingSheet"("organizationId");

-- CreateIndex
CREATE INDEX "CostingSheet_inquiryId_idx" ON "CostingSheet"("inquiryId");

-- CreateIndex
CREATE UNIQUE INDEX "CostingSheet_id_organizationId_key" ON "CostingSheet"("id", "organizationId");

-- CreateIndex
CREATE INDEX "AuditLog_organizationId_idx" ON "AuditLog"("organizationId");

-- CreateIndex
CREATE INDEX "AuditLog_entityId_idx" ON "AuditLog"("entityId");

-- CreateIndex
CREATE INDEX "AuditLog_module_idx" ON "AuditLog"("module");

-- CreateIndex
CREATE INDEX "TaTemplate_organizationId_idx" ON "TaTemplate"("organizationId");

-- CreateIndex
CREATE INDEX "TaTemplateMilestone_templateId_idx" ON "TaTemplateMilestone"("templateId");

-- CreateIndex
CREATE UNIQUE INDEX "OrderTaSchedule_orderId_key" ON "OrderTaSchedule"("orderId");

-- CreateIndex
CREATE INDEX "OrderTaSchedule_organizationId_idx" ON "OrderTaSchedule"("organizationId");

-- CreateIndex
CREATE INDEX "OrderTaSchedule_orderId_idx" ON "OrderTaSchedule"("orderId");

-- CreateIndex
CREATE INDEX "MilestoneExecution_scheduleId_idx" ON "MilestoneExecution"("scheduleId");

-- CreateIndex
CREATE INDEX "MilestoneExecution_organizationId_idx" ON "MilestoneExecution"("organizationId");

-- CreateIndex
CREATE INDEX "SampleRequest_organizationId_idx" ON "SampleRequest"("organizationId");

-- CreateIndex
CREATE INDEX "SampleRequest_orderId_idx" ON "SampleRequest"("orderId");

-- CreateIndex
CREATE INDEX "SampleRequest_inquiryId_idx" ON "SampleRequest"("inquiryId");

-- CreateIndex
CREATE INDEX "SampleRevision_sampleRequestId_idx" ON "SampleRevision"("sampleRequestId");

-- CreateIndex
CREATE INDEX "SampleRevision_organizationId_idx" ON "SampleRevision"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "Inquiry_inquiryNumber_key" ON "Inquiry"("inquiryNumber");

-- CreateIndex
CREATE INDEX "Inquiry_organizationId_idx" ON "Inquiry"("organizationId");

-- CreateIndex
CREATE INDEX "Inquiry_buyerUserId_idx" ON "Inquiry"("buyerUserId");

-- CreateIndex
CREATE INDEX "Inquiry_assignedUserId_idx" ON "Inquiry"("assignedUserId");

-- CreateIndex
CREATE INDEX "Inquiry_status_idx" ON "Inquiry"("status");

-- CreateIndex
CREATE INDEX "InquiryRecipient_inquiryId_idx" ON "InquiryRecipient"("inquiryId");

-- CreateIndex
CREATE INDEX "InquiryRecipient_supplierOrgId_idx" ON "InquiryRecipient"("supplierOrgId");

-- CreateIndex
CREATE INDEX "InquiryRecipient_assignedUserId_idx" ON "InquiryRecipient"("assignedUserId");

-- CreateIndex
CREATE INDEX "InquiryRecipient_status_idx" ON "InquiryRecipient"("status");

-- CreateIndex
CREATE UNIQUE INDEX "InquiryRecipient_inquiryId_supplierOrgId_key" ON "InquiryRecipient"("inquiryId", "supplierOrgId");

-- CreateIndex
CREATE INDEX "InquirySupplierResponse_recipientId_idx" ON "InquirySupplierResponse"("recipientId");

-- CreateIndex
CREATE INDEX "InquirySupplierResponse_inquiryId_idx" ON "InquirySupplierResponse"("inquiryId");

-- CreateIndex
CREATE INDEX "InquirySupplierResponse_supplierOrgId_idx" ON "InquirySupplierResponse"("supplierOrgId");

-- CreateIndex
CREATE INDEX "InquirySupplierResponse_status_idx" ON "InquirySupplierResponse"("status");

-- CreateIndex
CREATE INDEX "InquiryStyle_inquiryId_idx" ON "InquiryStyle"("inquiryId");

-- CreateIndex
CREATE INDEX "InquiryAttachment_inquiryId_idx" ON "InquiryAttachment"("inquiryId");

-- CreateIndex
CREATE INDEX "InquiryComment_inquiryId_idx" ON "InquiryComment"("inquiryId");

-- CreateIndex
CREATE INDEX "InquiryComment_recipientId_idx" ON "InquiryComment"("recipientId");

-- CreateIndex
CREATE INDEX "InquiryApprovalSnapshot_inquiryId_idx" ON "InquiryApprovalSnapshot"("inquiryId");

-- CreateIndex
CREATE INDEX "InquiryActivityEvent_inquiryId_idx" ON "InquiryActivityEvent"("inquiryId");

-- CreateIndex
CREATE INDEX "InquiryActivityEvent_recipientId_idx" ON "InquiryActivityEvent"("recipientId");

-- CreateIndex
CREATE INDEX "InquiryActivityEvent_createdAt_idx" ON "InquiryActivityEvent"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_quotationNumber_key" ON "Quotation"("quotationNumber");

-- CreateIndex
CREATE INDEX "Quotation_organizationId_idx" ON "Quotation"("organizationId");

-- CreateIndex
CREATE INDEX "Quotation_inquiryId_idx" ON "Quotation"("inquiryId");

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_id_organizationId_key" ON "Quotation"("id", "organizationId");

-- CreateIndex
CREATE INDEX "QuotationRevision_quotationId_idx" ON "QuotationRevision"("quotationId");

-- CreateIndex
CREATE INDEX "QuotationSlab_quotationRevisionId_idx" ON "QuotationSlab"("quotationRevisionId");

-- CreateIndex
CREATE INDEX "StyleBOM_organizationId_idx" ON "StyleBOM"("organizationId");

-- CreateIndex
CREATE INDEX "StyleBOM_orderId_idx" ON "StyleBOM"("orderId");

-- CreateIndex
CREATE INDEX "BOMItem_bomId_idx" ON "BOMItem"("bomId");

-- CreateIndex
CREATE UNIQUE INDEX "MaterialRequisition_requisitionNumber_key" ON "MaterialRequisition"("requisitionNumber");

-- CreateIndex
CREATE INDEX "MaterialRequisition_organizationId_idx" ON "MaterialRequisition"("organizationId");

-- CreateIndex
CREATE INDEX "MaterialRequisition_bomId_idx" ON "MaterialRequisition"("bomId");

-- CreateIndex
CREATE INDEX "RequisitionItem_requisitionId_idx" ON "RequisitionItem"("requisitionId");

-- CreateIndex
CREATE UNIQUE INDEX "PackingList_packingListNumber_key" ON "PackingList"("packingListNumber");

-- CreateIndex
CREATE INDEX "PackingList_organizationId_idx" ON "PackingList"("organizationId");

-- CreateIndex
CREATE INDEX "PackingList_orderId_idx" ON "PackingList"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "PackingList_id_organizationId_key" ON "PackingList"("id", "organizationId");

-- CreateIndex
CREATE INDEX "CartonItem_packingListId_idx" ON "CartonItem"("packingListId");

-- CreateIndex
CREATE UNIQUE INDEX "ExportDocumentPackage_packageNumber_key" ON "ExportDocumentPackage"("packageNumber");

-- CreateIndex
CREATE INDEX "ExportDocumentPackage_organizationId_idx" ON "ExportDocumentPackage"("organizationId");

-- CreateIndex
CREATE INDEX "ExportDocumentPackage_packingListId_idx" ON "ExportDocumentPackage"("packingListId");

-- CreateIndex
CREATE INDEX "ExternalFactory_organizationId_idx" ON "ExternalFactory"("organizationId");

-- CreateIndex
CREATE INDEX "ExternalOrder_organizationId_idx" ON "ExternalOrder"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalOrder_id_organizationId_key" ON "ExternalOrder"("id", "organizationId");

-- CreateIndex
CREATE INDEX "ExternalOrderTracking_externalOrderId_idx" ON "ExternalOrderTracking"("externalOrderId");

-- CreateIndex
CREATE INDEX "OrderVisibilityRule_organizationId_idx" ON "OrderVisibilityRule"("organizationId");

-- CreateIndex
CREATE INDEX "OrderVisibilityRule_orderId_idx" ON "OrderVisibilityRule"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "OrderVisibilityRule_orderId_role_key" ON "OrderVisibilityRule"("orderId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "OfficeTeam_id_organizationId_key" ON "OfficeTeam"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "OfficeTeam_organizationId_name_key" ON "OfficeTeam"("organizationId", "name");

-- CreateIndex
CREATE INDEX "TeamSeat_organizationId_userId_idx" ON "TeamSeat"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "TeamAllocation_organizationId_teamId_idx" ON "TeamAllocation"("organizationId", "teamId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamAllocation_orderId_organizationId_key" ON "TeamAllocation"("orderId", "organizationId");

-- CreateIndex
CREATE INDEX "WorkGrant_organizationId_recipientId_revokedAt_idx" ON "WorkGrant"("organizationId", "recipientId", "revokedAt");

-- CreateIndex
CREATE INDEX "WorkGrant_organizationId_orderId_idx" ON "WorkGrant"("organizationId", "orderId");

-- CreateIndex
CREATE INDEX "FloorAssignment_organizationId_userId_idx" ON "FloorAssignment"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "SupplierReporter_organizationId_userId_idx" ON "SupplierReporter"("organizationId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierReporter_externalOrderId_organizationId_key" ON "SupplierReporter"("externalOrderId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "ShipmentPlan_packingListId_key" ON "ShipmentPlan"("packingListId");

-- CreateIndex
CREATE INDEX "ShipmentPlan_organizationId_inspectorId_idx" ON "ShipmentPlan"("organizationId", "inspectorId");

-- CreateIndex
CREATE INDEX "ShipmentPlan_organizationId_coordinatorId_idx" ON "ShipmentPlan"("organizationId", "coordinatorId");

-- CreateIndex
CREATE UNIQUE INDEX "ShipmentPlan_orderId_organizationId_key" ON "ShipmentPlan"("orderId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "ShipmentPlan_packingListId_organizationId_key" ON "ShipmentPlan"("packingListId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "Dispatch_orderId_reference_key" ON "Dispatch"("orderId", "reference");

-- CreateIndex
CREATE INDEX "InquiryDesk_organizationId_teamId_idx" ON "InquiryDesk"("organizationId", "teamId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_costingSheetId_key" ON "CommercialOwner"("costingSheetId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_quotationId_key" ON "CommercialOwner"("quotationId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_invoiceRecordId_key" ON "CommercialOwner"("invoiceRecordId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_packingListId_key" ON "CommercialOwner"("packingListId");

-- CreateIndex
CREATE INDEX "CommercialOwner_organizationId_userId_idx" ON "CommercialOwner"("organizationId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_costingSheetId_organizationId_key" ON "CommercialOwner"("costingSheetId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_quotationId_organizationId_key" ON "CommercialOwner"("quotationId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_invoiceRecordId_organizationId_key" ON "CommercialOwner"("invoiceRecordId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOwner_packingListId_organizationId_key" ON "CommercialOwner"("packingListId", "organizationId");

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailVerificationToken" ADD CONSTRAINT "EmailVerificationToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuyerProfile" ADD CONSTRAINT "BuyerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderBuyerAccess" ADD CONSTRAINT "OrderBuyerAccess_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderBuyerAccess" ADD CONSTRAINT "OrderBuyerAccess_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderBuyerAccess" ADD CONSTRAINT "OrderBuyerAccess_buyerUserId_fkey" FOREIGN KEY ("buyerUserId") REFERENCES "BuyerProfile"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderBuyerAccess" ADD CONSTRAINT "OrderBuyerAccess_grantedByUserId_fkey" FOREIGN KEY ("grantedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrgMembership" ADD CONSTRAINT "OrgMembership_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrgMembership" ADD CONSTRAINT "OrgMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageTemplate" ADD CONSTRAINT "StageTemplate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderStage" ADD CONSTRAINT "OrderStage_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderStage" ADD CONSTRAINT "OrderStage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_merchandiserUserId_fkey" FOREIGN KEY ("merchandiserUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderLineItem" ADD CONSTRAINT "OrderLineItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderLineItem" ADD CONSTRAINT "OrderLineItem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageProgressLog" ADD CONSTRAINT "StageProgressLog_orderLineItemId_fkey" FOREIGN KEY ("orderLineItemId") REFERENCES "OrderLineItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageProgressLog" ADD CONSTRAINT "StageProgressLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageProgressLog" ADD CONSTRAINT "StageProgressLog_orderStageId_fkey" FOREIGN KEY ("orderStageId") REFERENCES "OrderStage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageProgressLog" ADD CONSTRAINT "StageProgressLog_loggedByUserId_fkey" FOREIGN KEY ("loggedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderDocument" ADD CONSTRAINT "OrderDocument_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderDocument" ADD CONSTRAINT "OrderDocument_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FabricInventoryItem" ADD CONSTRAINT "FabricInventoryItem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "YarnInventoryItem" ADD CONSTRAINT "YarnInventoryItem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationLog" ADD CONSTRAINT "NotificationLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamInvite" ADD CONSTRAINT "TeamInvite_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamInvite" ADD CONSTRAINT "TeamInvite_invitedByUserId_fkey" FOREIGN KEY ("invitedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceRecord" ADD CONSTRAINT "InvoiceRecord_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CostingSheet" ADD CONSTRAINT "CostingSheet_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CostingSheet" ADD CONSTRAINT "CostingSheet_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaTemplate" ADD CONSTRAINT "TaTemplate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaTemplateMilestone" ADD CONSTRAINT "TaTemplateMilestone_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "TaTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderTaSchedule" ADD CONSTRAINT "OrderTaSchedule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderTaSchedule" ADD CONSTRAINT "OrderTaSchedule_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MilestoneExecution" ADD CONSTRAINT "MilestoneExecution_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "OrderTaSchedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SampleRequest" ADD CONSTRAINT "SampleRequest_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SampleRequest" ADD CONSTRAINT "SampleRequest_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SampleRequest" ADD CONSTRAINT "SampleRequest_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SampleRevision" ADD CONSTRAINT "SampleRevision_sampleRequestId_fkey" FOREIGN KEY ("sampleRequestId") REFERENCES "SampleRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inquiry" ADD CONSTRAINT "Inquiry_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inquiry" ADD CONSTRAINT "Inquiry_buyerUserId_fkey" FOREIGN KEY ("buyerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inquiry" ADD CONSTRAINT "Inquiry_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inquiry" ADD CONSTRAINT "Inquiry_buyerProfileId_fkey" FOREIGN KEY ("buyerProfileId") REFERENCES "BuyerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryRecipient" ADD CONSTRAINT "InquiryRecipient_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryRecipient" ADD CONSTRAINT "InquiryRecipient_supplierOrgId_fkey" FOREIGN KEY ("supplierOrgId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryRecipient" ADD CONSTRAINT "InquiryRecipient_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquirySupplierResponse" ADD CONSTRAINT "InquirySupplierResponse_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "InquiryRecipient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryStyle" ADD CONSTRAINT "InquiryStyle_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryAttachment" ADD CONSTRAINT "InquiryAttachment_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryComment" ADD CONSTRAINT "InquiryComment_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryComment" ADD CONSTRAINT "InquiryComment_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "InquiryRecipient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryApprovalSnapshot" ADD CONSTRAINT "InquiryApprovalSnapshot_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryActivityEvent" ADD CONSTRAINT "InquiryActivityEvent_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_costingSheetId_fkey" FOREIGN KEY ("costingSheetId") REFERENCES "CostingSheet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationRevision" ADD CONSTRAINT "QuotationRevision_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationSlab" ADD CONSTRAINT "QuotationSlab_quotationRevisionId_fkey" FOREIGN KEY ("quotationRevisionId") REFERENCES "QuotationRevision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StyleBOM" ADD CONSTRAINT "StyleBOM_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StyleBOM" ADD CONSTRAINT "StyleBOM_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BOMItem" ADD CONSTRAINT "BOMItem_bomId_fkey" FOREIGN KEY ("bomId") REFERENCES "StyleBOM"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialRequisition" ADD CONSTRAINT "MaterialRequisition_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialRequisition" ADD CONSTRAINT "MaterialRequisition_bomId_fkey" FOREIGN KEY ("bomId") REFERENCES "StyleBOM"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialRequisition" ADD CONSTRAINT "MaterialRequisition_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequisitionItem" ADD CONSTRAINT "RequisitionItem_requisitionId_fkey" FOREIGN KEY ("requisitionId") REFERENCES "MaterialRequisition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackingList" ADD CONSTRAINT "PackingList_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackingList" ADD CONSTRAINT "PackingList_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CartonItem" ADD CONSTRAINT "CartonItem_packingListId_fkey" FOREIGN KEY ("packingListId") REFERENCES "PackingList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExportDocumentPackage" ADD CONSTRAINT "ExportDocumentPackage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExportDocumentPackage" ADD CONSTRAINT "ExportDocumentPackage_packingListId_fkey" FOREIGN KEY ("packingListId") REFERENCES "PackingList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExportDocumentPackage" ADD CONSTRAINT "ExportDocumentPackage_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalFactory" ADD CONSTRAINT "ExternalFactory_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalOrder" ADD CONSTRAINT "ExternalOrder_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalOrder" ADD CONSTRAINT "ExternalOrder_externalFactoryId_fkey" FOREIGN KEY ("externalFactoryId") REFERENCES "ExternalFactory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalOrderTracking" ADD CONSTRAINT "ExternalOrderTracking_externalOrderId_fkey" FOREIGN KEY ("externalOrderId") REFERENCES "ExternalOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderVisibilityRule" ADD CONSTRAINT "OrderVisibilityRule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficePosition" ADD CONSTRAINT "OfficePosition_userId_organizationId_fkey" FOREIGN KEY ("userId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficeTeam" ADD CONSTRAINT "OfficeTeam_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamSeat" ADD CONSTRAINT "TeamSeat_teamId_organizationId_fkey" FOREIGN KEY ("teamId", "organizationId") REFERENCES "OfficeTeam"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamSeat" ADD CONSTRAINT "TeamSeat_userId_organizationId_fkey" FOREIGN KEY ("userId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamAllocation" ADD CONSTRAINT "TeamAllocation_teamId_organizationId_fkey" FOREIGN KEY ("teamId", "organizationId") REFERENCES "OfficeTeam"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamAllocation" ADD CONSTRAINT "TeamAllocation_orderId_organizationId_fkey" FOREIGN KEY ("orderId", "organizationId") REFERENCES "Order"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkGrant" ADD CONSTRAINT "WorkGrant_orderId_organizationId_fkey" FOREIGN KEY ("orderId", "organizationId") REFERENCES "Order"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkGrant" ADD CONSTRAINT "WorkGrant_recipientId_organizationId_fkey" FOREIGN KEY ("recipientId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkGrant" ADD CONSTRAINT "WorkGrant_issuerId_organizationId_fkey" FOREIGN KEY ("issuerId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FloorAssignment" ADD CONSTRAINT "FloorAssignment_orderId_organizationId_fkey" FOREIGN KEY ("orderId", "organizationId") REFERENCES "Order"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FloorAssignment" ADD CONSTRAINT "FloorAssignment_userId_organizationId_fkey" FOREIGN KEY ("userId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierReporter" ADD CONSTRAINT "SupplierReporter_externalOrderId_organizationId_fkey" FOREIGN KEY ("externalOrderId", "organizationId") REFERENCES "ExternalOrder"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierReporter" ADD CONSTRAINT "SupplierReporter_userId_organizationId_fkey" FOREIGN KEY ("userId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShipmentPlan" ADD CONSTRAINT "ShipmentPlan_orderId_organizationId_fkey" FOREIGN KEY ("orderId", "organizationId") REFERENCES "Order"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShipmentPlan" ADD CONSTRAINT "ShipmentPlan_packingListId_organizationId_fkey" FOREIGN KEY ("packingListId", "organizationId") REFERENCES "PackingList"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShipmentPlan" ADD CONSTRAINT "ShipmentPlan_inspectorId_organizationId_fkey" FOREIGN KEY ("inspectorId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShipmentPlan" ADD CONSTRAINT "ShipmentPlan_coordinatorId_organizationId_fkey" FOREIGN KEY ("coordinatorId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dispatch" ADD CONSTRAINT "Dispatch_orderId_organizationId_fkey" FOREIGN KEY ("orderId", "organizationId") REFERENCES "ShipmentPlan"("orderId", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryDesk" ADD CONSTRAINT "InquiryDesk_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryDesk" ADD CONSTRAINT "InquiryDesk_teamId_organizationId_fkey" FOREIGN KEY ("teamId", "organizationId") REFERENCES "OfficeTeam"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommercialOwner" ADD CONSTRAINT "CommercialOwner_userId_organizationId_fkey" FOREIGN KEY ("userId", "organizationId") REFERENCES "OrgMembership"("userId", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommercialOwner" ADD CONSTRAINT "CommercialOwner_costingSheetId_organizationId_fkey" FOREIGN KEY ("costingSheetId", "organizationId") REFERENCES "CostingSheet"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommercialOwner" ADD CONSTRAINT "CommercialOwner_quotationId_organizationId_fkey" FOREIGN KEY ("quotationId", "organizationId") REFERENCES "Quotation"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommercialOwner" ADD CONSTRAINT "CommercialOwner_invoiceRecordId_organizationId_fkey" FOREIGN KEY ("invoiceRecordId", "organizationId") REFERENCES "InvoiceRecord"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommercialOwner" ADD CONSTRAINT "CommercialOwner_packingListId_organizationId_fkey" FOREIGN KEY ("packingListId", "organizationId") REFERENCES "PackingList"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;
