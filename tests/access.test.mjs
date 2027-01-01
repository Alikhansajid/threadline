import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";

const load = createRequire(import.meta.url);

test("sample summary distinguishes missing, same-day, invalid and unavailable approval data", async () => {
  let rows=[];
  const {getSampleAnalytics}=isolated("app/actions/sample",{
    "next/cache":{}, "@/app/actions/audit":{},
    "@/lib/auth-helpers":{getOrgContext:async()=>({organization:{id:"office"}})},
    "@/lib/order-scope":{sampleScope:ctx=>({organizationId:ctx.organization.id})},
    "@/lib/prisma":{prisma:{sampleRequest:{findMany:({where})=>{
      assert.equal(where.organizationId,"office");
      if(!rows)throw Error("Unavailable");
      return rows;
    }}}},
  });
  const empty=await getSampleAnalytics();
  assert.equal(empty.avgApprovalTimeDays,null);
  assert.equal(empty.avgRevisions,null);
  rows=[12,-24].map(hours=>({status:"APPROVED_WITH_COMMENTS",targetDate:new Date(0),currentRevision:1,
    revisions:[{createdAt:new Date(0),reviewedAt:new Date(hours*3600000),status:"APPROVED"}]}));
  const summary=await getSampleAnalytics();
  assert.equal(summary.avgApprovalTimeDays,"0.5");
  assert.equal(summary.overdue,0);
  rows=null;
  assert.equal(await getSampleAnalytics(),null);
});

// Execute the real TypeScript modules with an explicit import allowlist.
// Never load the application database, providers, or environment.
function isolated(file, mocks = {}, extension = ".ts", env = {}) {
  const source = readFileSync(new URL("../src/" + file + extension, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  const imports = id => {
    if (id === "@/lib/paging") return isolated("lib/paging");
    if (id === "server-only") return {};
    if (id === "@/components/useSearch") return isolated("components/useSearch", {react: load("react")});
    if (id === "@/lib/workflow-data") return isolated("lib/workflow-data");
    if (id === "./team-access" || id === "@/lib/team-access") return teamAccess;
    if (Object.hasOwn(mocks, id)) return mocks[id];
    if (id === "@/lib/shipments") return { shipmentsReady: () => false };
    if (id === "@/lib/operations") return { operationsReady: () => false };
    if (["zod", "crypto", "node:crypto"].includes(id)) return load(id);
    throw Error("Unexpected dependency: " + id);
  };
  const result = {};
  const run = new Function("exports", "require", "process", "console", outputText);
  run(result, imports, { env }, { error() {}, log() { assert.fail("Unexpected console output"); } });
  return result;
}

const teamAccess = isolated("lib/team-access");
const scopes = isolated("lib/order-scope");
const { orderScope } = scopes;
const staff = { userId: "employee", organization: { id: "office" }, role: "MARKETING_DEPARTMENT" };

test("order visibility is scoped to the office and assigned marketer", () => {
  assert.deepEqual(orderScope(staff), {
    organizationId: "office", deletedAt: null, merchandiserUserId: "employee",
  });
  assert.deepEqual(orderScope({ ...staff, role: "OWNER" }), { organizationId: "office", deletedAt: null });
  assert.throws(() => orderScope({ ...staff, role: "BUYER" }));
  assert.throws(() => orderScope({ ...staff, userId: "" }));
});

function accountActions(prisma, user = { id: "employee" }) {
  return isolated("app/actions/user", {
    "@/lib/prisma": { prisma }, "@/auth": { auth: async () => ({ user }) },
    "next/cache": { revalidatePath() {} }, "@/lib/password": { hashPassword: async () => "test-hash" },
    "@/lib/runtime-store": { allowRequest: async () => true },
  });
}

test("profile writes use the active account and reject caller-supplied identity", async () => {
  const writes = [];
  const actions = accountActions({ user: { update: args => writes.push(args) } });
  const profile = { firstName: " A ", lastName: "B" };
  assert.ok((await actions.updateUserProfile({ ...profile, userId: "other" })).error);
  assert.ok((await actions.updateUserProfile({ ...profile, lastName: "   " })).error);
  assert.ok((await actions.changePassword({ userId: "other", newPassword: "Example123", confirmPassword: "Example123" })).error);
  assert.ok((await accountActions({}, null).updateUserProfile(profile)).error);
  await actions.updateUserProfile(profile);
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].where, { id: "employee", deletedAt: null });
  assert.equal(writes[0].data.firstName, "A");
});

test("reset requests never return a URL or token, including when delivery is unavailable", async () => {
  for (const user of [null, { id: "employee" }]) {
    const actions = accountActions({
      user: { findUnique: () => user }, passwordResetToken: { create() {} },
    });
    assert.deepEqual(await actions.sendPasswordReset({ email: "staff@example.com" }), { success: true });
  }
});

test("a stale reset claim cannot write a new password", async () => {
  const actions = accountActions({
    passwordResetToken: { findUnique: () => ({ userId: "employee" }) },
    $transaction: fn => fn({ passwordResetToken: { updateMany({ where }) {
      assert.equal(where.usedAt, null);
      assert.ok(where.expiresAt.gt instanceof Date);
      return { count: 0 };
    } } }),
  });
  assert.ok((await actions.resetPassword({ token: "a".repeat(64), newPassword: "Example123" })).error);
});

function invitationActions(token, tx) {
  const invitation = isolated("lib/invitation", {
    "next/headers": { cookies: () => ({ get: () => ({ value: token }) }) },
  });
  return isolated("app/actions/invite", {
    "@/auth": { auth: async () => ({ user: { id: "employee", email: "Staff@example.com" } }) },
    "@/lib/invitation": invitation, "@/lib/prisma": { prisma: { $transaction: fn => fn(tx) } },
  });
}

test("membership acceptance requires the link, invited account, pending state and expiration check", async () => {
  assert.ok((await invitationActions(null).acceptInviteAction("invite")).error);
  const result = await invitationActions("b".repeat(64), {
    teamInvite: { findFirst({ where }) {
      assert.equal(where.id, "invite");
      assert.equal(where.invitedEmail, "staff@example.com");
      assert.equal(where.status, "PENDING");
      assert.ok(where.expiresAt.gt instanceof Date);
      assert.equal(where.tokenHash.length, 64);
      assert.notEqual(where.tokenHash, "b".repeat(64));
      return null;
    } },
  }).acceptInviteAction("invite");
  assert.ok(result.error);
});

test("declining a valid invitation changes only the invitation", async () => {
  let status;
  const result = await invitationActions("a".repeat(64), {
    user: { findFirst: () => ({ email: "staff@example.com" }) },
    teamInvite: {
      findFirst: () => ({ organizationId: "office", role: "OWNER" }),
      updateMany({ data }) { status = data.status; return { count: 1 }; },
    },
  }).declineInviteAction("invite");
  assert.equal(status, "DECLINED");
  assert.ok(result.success);
});

test("a lost invitation race leaves membership untouched", async () => {
  const result = await invitationActions("a".repeat(64), {
    user: { findFirst: () => ({ email: "staff@example.com" }) },
    teamInvite: {
      findFirst: () => ({ organizationId: "office", role: "MARKETING_DEPARTMENT" }),
      updateMany: () => ({ count: 0 }),
    },
    orgMembership: { findFirst: () => null },
  }).acceptInviteAction("invite");
  assert.ok(result.error);
});

test("a marketing invitation creates a membership only in the inviting office", async () => {
  let membership;
  const result = await invitationActions("a".repeat(64), {
    user: { findFirst: () => ({ email: "staff@example.com" }) },
    teamInvite: {
      findFirst: () => ({ organizationId: "office", role: "MARKETING_DEPARTMENT" }),
      updateMany: () => ({ count: 1 }),
    },
    orgMembership: { findFirst: () => null, upsert({ create }) { membership = create; } },
  }).acceptInviteAction("invite");
  assert.equal(result.organizationId, "office");
  assert.deepEqual(membership, { userId: "employee", organizationId: "office", role: "MARKETING_DEPARTMENT" });
});


function assignments(role, tx, canAccess = true) {
  return isolated("app/actions/order", {
    "@/lib/order-scope": scopes,
    "@/lib/prisma": { prisma: { $transaction: fn => fn(tx) } },
    "@/lib/auth-helpers": { getOrgContext: () => ({ ...staff, role }) },
    "@/lib/subscription-gate": { getSubscriptionAccess: () => ({ canAccess }) },
    "@/lib/buyer-notifications": {}, "@/app/actions/portal": {},
    "next/cache": { revalidatePath() {} },
  });
}

test("only active office owners can assign work in this milestone", async () => {
  for (const role of ["PRODUCTION_DEPARTMENT", "MARKETING_DEPARTMENT"]) {
    assert.ok((await assignments(role).assignOrder("po", "new", null)).error);
  }
  assert.ok((await assignments("OWNER", {}, false).assignOrder("po", "new", null)).error);
});

test("missing active marketing membership in this office prevents reassignment", async () => {
  const order = assignments("OWNER", {
    orgMembership: { findFirst({ where }) {
      assert.deepEqual(where, {
        userId: "new", organizationId: "office", role: "MARKETING_DEPARTMENT",
        deletedAt: null, user: { deletedAt: null },
      });
      return null;
    } },
  });
  assert.ok((await order.assignOrder("po", "new", null)).error);
});

test("assignment checks the previous assignee before changing an active order", async () => {
  for (const count of [0, 1]) {
    const order = assignments("OWNER", {
      orgMembership: { findFirst: () => ({ id: "membership" }) },
      order: { updateMany({ where, data }) {
        assert.deepEqual(where, {
          id: "po", organizationId: "office", deletedAt: null, merchandiserUserId: "old",
        });
        assert.deepEqual(data, { merchandiserUserId: "new" });
        return { count };
      } },
    });
    const result = await order.assignOrder("po", "new", "old");
    assert.equal(Boolean(result.success), count === 1);
  }
});

test("linked packing lists follow the order scope while standalone lists follow ownership", () => {
  const { packingScope } = isolated("lib/order-scope");
  assert.deepEqual(packingScope({ ...staff, ownershipEnabled: true }), {
    organizationId: "office", OR: [{ orderId: null, ownership: { is: { userId: staff.userId, organizationId: "office" } } }, { order: orderScope(staff) }],
  });
});

test("management sees the office, leaders see only led teams plus personal orders", () => {
  for (const title of ["MARKETING_HEAD", "MANAGING_DIRECTOR"]) {
    const ctx = { ...staff, title, teamsEnabled: true };
    assert.deepEqual(orderScope(ctx), { organizationId: "office", deletedAt: null });
    assert.ok(teamAccess.approvesPrices(ctx));
  }
  assert.equal(teamAccess.approvesPrices({ ...staff, role: "OWNER", teamsEnabled: true }), false);
  assert.equal(teamAccess.approvesPrices({ ...staff, role: "OWNER", teamsEnabled: false }), true);
  const leader = { ...staff, teamIds: ["a","b","c"], ledTeamIds: ["a","b"] };
  assert.deepEqual(orderScope(leader).OR, [
    { merchandiserUserId: "employee" }, { allocation: { teamId: { in: ["a","b"] }, organizationId: "office" } },
  ]);
  assert.equal(teamAccess.acceptsGrant(leader.ledTeamIds, "c"), false);
  assert.equal(teamAccess.canAllocate(leader, "a", "b"), false);
  assert.equal(teamAccess.canAllocate(leader, "a", "a"), true);
  assert.deepEqual(orderScope({ ...staff, teamIds: ["a"] }), orderScope(staff));
});

function work(actor, tx, people = {}) {
  const events = [];
  const { changeWork } = isolated("app/actions/teams", {
    "@/lib/prisma": { prisma: { $transaction: fn => fn({ milestoneExecution: { updateMany() {} }, sampleRequest: { updateMany() {} }, auditLog: { create: e => events.push(e.data) }, ...tx }) } },
    "@/lib/auth-helpers": { getOrgContext: () => ({ ...staff, teamsEnabled: true }) },
    "@/lib/team-store": { staffAuthority: (_, office, id) => office === "office" &&
      (id === staff.userId ? { ...staff, ledTeamIds: [], ...actor } : people[id]) },
    "@/lib/subscription-gate": { getSubscriptionAccess: () => ({ canAccess: true }) },
    "next/cache": { revalidatePath() {} },
  });
  return { events, submit: fields => {
    const form = new FormData();
    for (const [key, value] of Object.entries({ office: "office", ...fields })) form.set(key, value);
    return changeWork({}, form);
  } };
}

test("team assignment rejects other offices, non-members, stale assignments and peers", async () => {
  const writes = [];
  const tx = {
    officeTeam: { findFirst: () => ({ id: "a" }) },
    order: { findFirst: () => ({ id: "o", allocation: { teamId: "a" }, merchandiserUserId: "old" }),
      update: q => writes.push(q.data) },
    workGrant: { updateMany: q => writes.push(q.where) },
    teamAllocation: { upsert: () => {} },
  };
  const people = { next: { teamIds: ["a"] }, other: { teamIds: ["b"] } };
  const request = { op: "assign", team: "a", originalTeam: "a", previous: "old", employee: "next", order: "o" };
  const { submit, events } = work({ ledTeamIds: ["a"] }, tx, people);
  for (const change of [{ office: "other" }, { previous: "" }, { employee: "other" }, { employee: "unknown" }, { team: "b" }]) {
    assert.ok((await submit({ ...request, ...change })).error);
  }
  assert.ok((await work({}, tx, people).submit(request)).error);
  assert.deepEqual(writes, []);
  assert.ok((await submit(request)).success);
  assert.deepEqual(writes, [{ organizationId: "office", orderId: "o", revokedAt: null }, { merchandiserUserId: "next" }]);
  assert.equal(events.length, 1);
});

test("only the named cover can record follow-ups within the active date window", async () => {
  let kind = "VIEW", recipientId = "employee", where;
  const { submit, events } = work({}, { workGrant: { findFirst: q => {
    where = q.where;
    return { kind, recipientId, orderId: "o", order: { allocation: null } };
  } } });
  const note = { op: "followup", grant: "g", note: "Sample sent" };
  assert.ok((await submit(note)).error);
  kind = "ASSIST";
  assert.ok((await submit(note)).error);
  kind = "COVER";
  recipientId = "other";
  assert.ok((await submit(note)).error);
  recipientId = "employee";
  assert.ok((await submit(note)).success);
  assert.ok(where.startsAt.lte instanceof Date);
  assert.deepEqual(where.OR, [{ endsAt: null }, { endsAt: { gt: where.startsAt.lte } }]);
  assert.equal(where.revokedAt, null);
  assert.equal(where.organizationId, "office");
  assert.deepEqual(events.map(e => e.action), ["FOLLOWUP"]);
});

test("handover requires an owner and a successor on every affected team", async () => {
  const writes = [];
  const update = key => ({ updateMany: q => writes.push([key, q.data]) });
  const tx = { order: { ...update("orders"), findMany: () => [{ id: "o", allocation: { teamId: "a" } }] },
    inquiry: update("inquiry"), inquiryRecipient: update("recipient"), sampleRequest: update("sample"),
    workGrant: update("grants"), teamSeat: { deleteMany() {} }, officePosition: { deleteMany() {} },
    orgMembership: update("membership"), user: { findUniqueOrThrow: () => ({ email: "old@example.test" }) },
    teamInvite: update("invites") };
  const people = { old: staff, next: { userId: "next", teamIds: [] } };
  const request = { op: "depart", employee: "old", replacement: "next", confirm: "yes" };
  const { submit } = work({ role: "OWNER" }, tx, people);
  assert.ok((await submit(request)).error);
  people.next.teamIds.push("a");
  assert.ok((await work({ title: "MARKETING_HEAD" }, tx, people).submit(request)).error);
  assert.deepEqual(writes, []);
  assert.ok((await submit(request)).success);
  assert.deepEqual(writes.map(([key]) => key), ["orders","inquiry","recipient","sample","grants","membership","invites"]);
  assert.equal(writes[0][1].merchandiserUserId, "next");
  assert.ok(writes[5][1].deletedAt instanceof Date);
});

test("commercial links follow order scope without expanding ordinary shares", async () => {
  let where;
  const { commercialScope } = isolated("lib/commercial-scope", {
    "@/lib/auth-helpers": {}, "@/lib/order-scope": scopes,
    "@/lib/prisma": { prisma: { order: { findMany: q => { where = q.where; return [{ id: "mine" }]; } } } },
  });
  const { costing, quotation } = await commercialScope(staff);
  assert.deepEqual(where, orderScope(staff));
  assert.deepEqual(costing.OR, [{ linkedOrderId: null }, { linkedOrderId: { in: ["mine"] } }]);
  assert.deepEqual(quotation.AND[2].OR[1], { convertedOrderId: { in: ["mine"] } });
  const owned = await commercialScope({ ...staff, ownershipEnabled: true });
  const personal = { ownership: { is: { userId: "employee", organizationId: "office" } } };
  assert.deepEqual(owned.costing.AND[1].OR.at(-1), personal);
  assert.deepEqual(owned.quotation.AND[3].OR.at(-1), personal);
  assert.deepEqual(owned.invoice.OR, [{ orderId: null, ...personal }, { orderId: { in: ["mine"] } }]);
  assert.deepEqual((await commercialScope({ ...staff, role: "OWNER" })).invoice, { organizationId: "office" });
  await assert.rejects(commercialScope({ ...staff, role: "PRODUCTION_DEPARTMENT" }));
});

test("rendered team workspace separates view-only, assistant, leave and management controls", async () => {
  const { renderToStaticMarkup } = load("react-dom/server");
  const { jsx } = load("react/jsx-runtime");
  const ctx = { ...staff, teamsEnabled: true, teamIds: [], ledTeamIds: [] };
  const grant = { kind: "VIEW", id: "g", order: { id: "o", deadline: new Date(), buyerName: "BuyerOne", lineItems: [] } };
  const empty = { findMany: () => [] };
  const prisma = {
    orgMembership: empty, order: {...empty,count:()=>0}, officeTeam: empty,
    workGrant: { findMany: q => q.where.recipientId ? [grant] : [] },
    costingSheet: { findMany: () => [{ sheetNumber: "COST-1", linkedOrderId: "o", salePriceUSD: 10, netPriceUSD: 8 }] },
  };
  const { default: Page } = isolated("app/dashboard/teams/page", {
    "@/components/ServerPager":{ServerPager:()=>null},
    "react/jsx-runtime": load("react/jsx-runtime"), "next/link": "a", "next/navigation": {},
    "lucide-react": { Users: "i", BriefcaseBusiness: "i", CalendarClock: "i", Share2: "i" },
    "@/lib/auth-helpers": { getOrgContext: () => ctx }, "@/lib/order-scope": scopes,
    "@/lib/prisma": { prisma }, "./WorkForm": ({ label }) => jsx("button", { children: label }),
  }, ".tsx");
  const render = async view => renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ view }) }));
  const shared = await render("shared");
  assert.match(shared, /BuyerOne/);
  assert.doesNotMatch(shared, /COST-1|Record follow-up|Manage teams|orders\/o/);
  grant.kind = "ASSIST";
  assert.doesNotMatch(await render("shared"), /BuyerOne/);
  ctx.title = "ASSISTANT";
  assert.match(await render("shared"), /Margin 20.0%/);
  grant.kind = "COVER";
  const cover = await render("cover");
  assert.match(cover, /Record follow-up/);
  assert.doesNotMatch(cover, /COST-1/);
  ctx.title = "MARKETING_HEAD";
  assert.match(await render("setup"), /Create team/);
  assert.doesNotMatch(await render("setup"), /Transfer &amp; remove/);
  ctx.teamsEnabled = false;
  assert.match(await render("mine"), /Team setup is pending/);
});

test("only management can send or accept a quotation, including direct action calls", async () => {
  const ctx = { ...staff, teamsEnabled: true };
  const updates = [];
  const { updateQuotationStatus } = isolated("app/actions/quotation", {
    "@/lib/auth-helpers": { getOrgContext: () => ctx },
    "@/lib/order-scope": scopes, "@/lib/commercial-scope": { commercialScope: () => ({ quotation: {} }) },
    "@/lib/prisma": { prisma: { quotation: { findUnique: () => ({ organizationId: "office", status: "DRAFT", activeRevisionNumber: 1 }) }, $transaction: fn => fn({ quotation: { update: q => updates.push(q.data) }, auditLog: { create() {} } }) } },
    "@/app/actions/audit": { recordAuditEvent() {} }, "@/lib/converted-order": {}, "next/cache": { revalidatePath() {} },
  });
  for (const status of ["ACCEPTED", "SENT_TO_BUYER", { set: "ACCEPTED" }, "CONVERTED_TO_ORDER"]) {
    assert.ok((await updateQuotationStatus("q", 1, status)).error);
  }
  assert.deepEqual(updates, []);
  ctx.title = "MANAGING_DIRECTOR";
  assert.ok((await updateQuotationStatus("q", 2, "SENT_TO_BUYER")).error);
  assert.ok((await updateQuotationStatus("q", 1, "ACCEPTED")).error);
  await updateQuotationStatus("q", 1, "SENT_TO_BUYER");
  assert.deepEqual(updates, [{ status: "SENT_TO_BUYER" }]);
});

test("dated cover keeps ownership, rejects invalid dates and cannot create financial access", async () => {
  const grants = [];
  const tx = {
    order: { findFirst: () => ({ id: "o", allocation: { teamId: "a" }, merchandiserUserId: "employee" }) },
    workGrant: { findFirst: () => null, create: q => grants.push(q.data) },
  };
  const people = { substitute: { userId: "substitute", ledTeamIds: [] } };
  const { submit } = work({}, tx, people);
  const request = { op: "grant", kind: "COVER", order: "o", employee: "substitute", start: "2099-10-02", end: "2099-10-04" };
  for (const change of [{ start: "" }, { end: "" }, { end: "2099-10-01" }, { kind: "ASSIST" }, { kind: "VIEW" }]) {
    assert.ok((await submit({ ...request, ...change })).error);
  }
  assert.deepEqual(grants, []);
  assert.ok((await submit(request)).success);
  assert.equal(grants[0].endsAt.toISOString(), "2099-10-05T00:00:00.000Z");
  assert.equal(grants[0].issuerId, "employee");
  assert.equal(grants[0].kind, "COVER");
});

const localOnly = { react: { cache: fn => fn }, "@/lib/prisma": {} };
const operations = isolated("lib/operations", localOnly);
const shipping = isolated("lib/shipments", localOnly);

function workflow(actor, tx, shipment = false) {
  const events = [];
  const ctx = { ...staff, teamsEnabled: true, ...actor };
  const actions = isolated(shipment ? "app/actions/shipments" : "app/actions/operations", {
    "@/lib/auth-helpers": { getOrgContext: () => ctx },
    "@/lib/team-store": { staffAuthority: (_, org, id) => org === "office" && id === ctx.userId ? ctx : null },
    "@/lib/order-scope": scopes,
    "@/lib/operations": { ...operations, operationsReady: () => true },
    "@/lib/shipments": { ...shipping, shipmentsReady: () => true },
    "@/lib/prisma": { prisma: { $transaction: (fn, opts) => {
      assert.equal(opts.isolationLevel, "Serializable");
      return fn({ ...tx, auditLog: { create: q => events.push(q.data) } });
    } } },
    "next/cache": { revalidatePath() {} }, "./progress": {},
    "@/lib/subscription-gate": { getSubscriptionAccess: () => ({ canAccess: true }) },
  });
  return { events, submit: fields => {
    const form = new FormData();
    for (const [key, value] of Object.entries({ office: "office", ...fields })) form.set(key, value);
    return (shipment ? actions.shippingAction : actions.operate)({}, form);
  } };
}

test("production scope, independent identifiers, stage limits and units", () => {
  assert.deepEqual(orderScope({ ...staff, role: "PRODUCTION_DEPARTMENT" }), {
    organizationId: "office", deletedAt: null, floorWork: { some: { userId: "employee", organizationId: "office" } },
  });
  for (const showBuyer of [true, false]) for (const showPo of [true, false]) {
    const labels = operations.floorLabels({ id: "internal", buyerName: "Buyer", poNumber: "PO" }, { showBuyer, showPo });
    assert.deepEqual(labels, { reference: "Work INTERNAL", buyer: showBuyer ? "Buyer" : null, po: showPo ? "PO" : null });
  }
  assert.equal(operations.allowedStage([], "a"), false);
  assert.equal(operations.allowedStage(["b"], "a"), false);
  const stages = [{ id: "a" }, { id: "b" }];
  const logs = [{ orderStageId: "a", quantity: 30 }, { orderStageId: "b", quantity: 20 }];
  assert.equal(operations.availableUnits(stages,0,100,logs).remaining, 70);
  assert.equal(operations.availableUnits(stages,1,100,logs).remaining, 10);
});

test("only management can assign active floor staff and flags default to hidden", async () => {
  const changes = [];
  let member = null;
  const tx = { order: { findFirst: () => ({ id: "o" }) }, orgMembership: { findFirst: () => member },
    floorAssignment: { upsert: q => changes.push(q.create) } };
  const manager = workflow({ title: "MARKETING_HEAD" }, tx);
  const fields = { op: "floor", order: "o", employee: "p" };
  assert.ok((await manager.submit(fields)).error);
  member = { userId: "p" };
  assert.ok((await workflow({ ledTeamIds: ["a"] }, tx).submit(fields)).error);
  assert.ok((await manager.submit({ ...fields, office: "elsewhere" })).error);
  assert.ok((await manager.submit(fields)).success);
  assert.deepEqual(changes, [{ orderId: "o", organizationId: "office", userId: "p", showBuyer: false, showPo: false }]);
});

test("purchase review, issuance and cumulative receipts have distinct guards", async () => {
  const item = { id: "i", requiredQty: 10, receivedQty: 0 };
  const req = { id: "r", orderId: "o", status: "SUBMITTED_TO_PURCHASE", requestedByUserId: "employee", items: [item] };
  let query;
  const tx = { materialRequisition: { findFirst: q => { query = q.where; return req; },
    update: q => Object.assign(req,q.data) }, requisitionItem: { update: q => Object.assign(item,q.data) } };
  const manager = workflow({ title: "MERCHANDISING_MANAGER" }, tx);
  const purchase = { op: "purchase", req: "r", decision: "approve", version: new Date().toISOString() };
  assert.ok((await manager.submit(purchase)).error);
  req.requestedByUserId = "other";
  assert.ok((await workflow({},tx).submit(purchase)).error);
  assert.ok((await manager.submit({ ...purchase, decision: "issue" })).error);
  assert.ok((await manager.submit(purchase)).success);
  assert.deepEqual(query.OR, [{ order: orderScope(staff) }]);
  assert.equal(req.status, "APPROVED");
  const receipt = { ...purchase, op: "receipt", item: "i", quantity: 4 };
  assert.ok((await manager.submit(receipt)).error);
  assert.ok((await manager.submit({ ...purchase, decision: "issue" })).success);
  assert.equal(item.orderedQty, 10);
  assert.ok((await manager.submit(receipt)).success);
  assert.equal(req.status, "PARTIALLY_RECEIVED");
  for (const quantity of [0, 4, 11]) assert.ok((await manager.submit({ ...receipt, quantity })).error);
  assert.ok((await manager.submit({ ...receipt, quantity: 10 })).success);
  assert.equal(req.status, "FULFILLED");
  assert.equal(manager.events.length, 4);
});

test("supplier reports require assigned employee and respect factory order quantity", async () => {
  const order = { id: "o", totalQty: 10, reporter: { userId: "other" }, status: "IN_PRODUCTION" };
  const reports = [];
  const { submit, events } = workflow({}, { externalOrder: { findFirst: () => order },
    externalOrderTracking: { create: q => reports.push(q.data) } });
  const report = { op: "report", order: "o", stage: "Cutting", units: 7, source: "VISIT", reported: "2025-01-01", notes: "Visit 1" };
  assert.ok((await submit(report)).error);
  order.reporter.userId = staff.userId;
  assert.ok((await submit({ ...report, units: 11 })).error);
  assert.ok((await submit({ ...report, reported: "2099-01-01" })).error);
  assert.ok((await submit(report)).success);
  assert.equal(reports.length, 1);
  assert.equal(events[0].userId, staff.userId);
});

test("hold, documents, release, partial dispatch, stale revision and final balance", async () => {
  const plan = { revision: 1, inspectorId: "qa", coordinatorId: "shipping", state: "PENDING",
    packing: { status: "FINALISED", isValidated: true, totalPcsPacked: 100, orderId: "o" }, dispatches: [] };
  const order = { orderStatus: "PACKING", lineItems: [{ totalQty: 100 }], shipment: plan };
  const tx = { order: { findFirst: () => order, update: q => Object.assign(order, q.data) },
    shipmentPlan: { update: q => Object.assign(plan, q.data, { revision: plan.revision + 1 }) },
    sampleRequest: { findFirst: () => null },
    exportDocumentPackage: { findMany: () => [{ packageNumber: "DOC" }], updateMany() {} },
    dispatch: { create: q => plan.dispatches.push(q.data) } };
  const act = (userId, op, extra = {}) => workflow({ userId, role: userId === "md" ? "OWNER" : staff.role },tx,true)
    .submit({ order: "o", op, revision: plan.revision, ...extra });
  const dispatch = { reference: "BL-1", pieces: 60, shippedOn: "2025-01-01" };
  assert.ok((await act("qa","inspect",{ decision: "HOLD", finding: "Seam" })).success);
  assert.ok((await act("shipping","documents",{ reference: "OTHER" })).error);
  assert.ok((await act("shipping","documents",{ reference: "DOC" })).success);
  assert.ok((await act("md","release")).error);
  assert.ok((await act("shipping","dispatch",dispatch)).error);
  assert.ok((await act("qa","inspect",{ decision: "PASSED", finding: "Repaired" })).success);
  assert.ok((await act("qa","release")).error);
  assert.ok((await act("md","release")).success);
  assert.ok((await act("other","dispatch",dispatch)).error);
  assert.ok((await act("shipping","dispatch",{ ...dispatch, revision: 1 })).error);
  assert.ok((await act("shipping","dispatch",dispatch)).success);
  assert.equal(order.orderStatus, "READY_FOR_SHIPMENT");
  assert.equal(shipping.balance(100,100,plan.dispatches).remaining, 40);
  assert.ok((await act("shipping","dispatch",{ ...dispatch, reference: "BL-2" })).error);
  assert.ok((await act("shipping","dispatch",{ ...dispatch, reference: "BL-2", pieces: 40 })).success);
  assert.equal(order.orderStatus, "COMPLETED");
  assert.equal(plan.dispatches.length, 2);
});

test("production rendering withholds identifiers, deadline, prices and hidden stages", async () => {
  const { renderToStaticMarkup } = load("react-dom/server");
  const job = { showPo: false, showBuyer: false, order: { id: "internal", buyerName: "HiddenBuyer", poNumber: "HiddenPO",
    deadline: new Date("2026-09-11"), sampleRequests: [], orderStatus: "IN_PRODUCTION", stages: [{ id: "a", name: "Cutting" }, { id: "b", name: "HiddenStage" }],
    lineItems: [{ id: "l", styleName: "Polo", unitPrice: 4567, totalQty: 80, stageProgress: [] }] } };
  let query;
  const { default: Page } = isolated("app/production/page", {
    "@/components/ServerPager":{ServerPager:()=>null},
    "react/jsx-runtime": load("react/jsx-runtime"), "next/navigation": {}, "@/auth": {},
    "@/lib/auth-helpers": { getStaffContext: () => ({ ...staff, role: "PRODUCTION_DEPARTMENT", isProductionDepartment: true }) },
    "@/lib/operations": { ...operations, operationsReady: () => true },
    "@/lib/subscription-gate": { getSubscriptionAccess: () => ({ canAccess: true }) },
    "@/components/OperationForm": () => null,
    "@/lib/prisma": { prisma: { floorAssignment: { count:()=>1, findMany: q => { query = q; return [job]; } },
      orderVisibilityRule: { findMany: () => [{ orderId: "internal", visibleStageIds: ["a"], showDeadline: false }] } } },
  }, ".tsx");
  const html = renderToStaticMarkup(await Page({searchParams: Promise.resolve({})}));
  assert.equal(query.where.userId, "employee");
  assert.equal(query.where.organizationId, "office");
  assert.match(html, /Cutting/);
  assert.match(html, /Work INTERNAL/);
  assert.doesNotMatch(html, /HiddenBuyer|HiddenPO|2026-09-11|4567|HiddenStage/);
  const heldJobs = () => Page({searchParams: Promise.resolve({view:"blocked"})});
  assert.doesNotMatch(renderToStaticMarkup(await heldJobs()), /Work INTERNAL/);
  job.order.sampleRequests.push({ id: "required" });
  assert.match(renderToStaticMarkup(await heldJobs()), /Output blocked/);
});

test("general office actions redirect production accounts while dedicated reporting can load membership", async () => {
  const { getOrgContext, getStaffContext } = isolated("lib/auth-helpers", {
    react: load("react"),
    "./subscription-gate": {},
    "next/navigation": { redirect: path => { throw Error(path); } },
    "@/lib/team-store": {}, "@/auth": { auth: () => ({ user: { id: "employee", organizationId: "office" } }) },
    "@/lib/prisma": { prisma: { organization: { findUnique: () => ({ id: "office" }) },
      orgMembership: { findFirst: () => ({ role: "PRODUCTION_DEPARTMENT" }) } } },
  });
  assert.equal((await getStaffContext()).isProductionDepartment, true);
  await assert.rejects(getOrgContext(), /production/);
});

const conversion = isolated("lib/converted-order", { "./default-stages": isolated("lib/default-stages") });

function inquiryActions(prisma, userId = "buyer", context = staff) {
  return isolated("app/actions/inquiry", {
    "@/auth": { auth: () => ({ user: { id: userId } }) },
    "@/lib/auth-helpers": { getOrgContext: () => context },
    "@/lib/converted-order": conversion, "@/lib/order-scope": scopes,
    "@/lib/team-store": { inquiryTeamsAvailable: () => true },
    "@/lib/prisma": { prisma }, "@/lib/commercial-scope": {}, "@prisma/client": {},
    "next/cache": { revalidatePath() {} },
  });
}

test("inquiry scope uses only led teams and personal assignments, including before team migration", () => {
  const leader = { ...staff, inquiryTeams: true, teamIds: ["a","b"], ledTeamIds: ["a"] };
  assert.deepEqual(scopes.recipientScope(leader), { supplierOrgId: "office", OR: [
    { assignedUserId: "employee" }, { inquiry: { desks: { some: { organizationId: "office", teamId: { in: ["a"] } } } } },
  ] });
  assert.deepEqual(scopes.recipientScope({ ...leader, inquiryTeams: false }).OR, [{ assignedUserId: "employee" }]);
  assert.deepEqual(scopes.recipientScope({ ...staff, title: "MARKETING_HEAD" }), { supplierOrgId: "office" });
  assert.throws(() => scopes.recipientScope({ ...staff, role: "PRODUCTION_DEPARTMENT" }));
  assert.deepEqual(scopes.sampleScope(leader).OR, [{ order: orderScope(leader) }, { orderId: null, assignedUserId: "employee" }]);
});

test("buyer list excludes internal supplier notes and draft prices", async () => {
  let query;
  const actions = inquiryActions({ inquiry: { count:()=>1,findMany: q => {
    query = q;
    return [{ recipients: [{ id: "r", internalNotes: "confidential", responses: [{ internalCosting: "secret", quotedPrice: 12 }] }] }];
  } } });
  const result = await actions.getBuyerInquiries();
  assert.equal(result.success, true);
  assert.doesNotMatch(JSON.stringify(result), /confidential|secret|internalCosting/);
  assert.equal(query.include.recipients.include.responses.where.status.in.includes("DRAFT"), false);
  assert.deepEqual(query.include.recipients.include.responses.where.approvedAt, { not: null });
});

test("inquiry conversion refuses wrong actors and unapproved, empty and duplicate orders", async () => {
  const response = { supplierOrgId: "office", inquiryId: "i", status: "ACCEPTED", quotedPrice: 11 };
  const recipient = { id: "r", supplierOrgId: "office", status: "ACCEPTED", assignedUserId: "employee", responses: [response] };
  const inquiry = { id: "i", status: "ACCEPTED", buyerUserId: "buyer", styles: [{ id: "s", quantity: 0 }], recipients: [recipient] };
  let attempts = 0;
  const db = { inquiry: { findUnique: () => inquiry }, inquiryRecipient: { findFirst: () => null },
    order: { count: () => { attempts++; return 0; } } };
  const buyer = inquiryActions(db);
  assert.ok((await buyer.convertInquiryToOrder("i")).error);
  Object.assign(response, { approvedAt: new Date(), approvedByUserId: "head" });
  assert.ok((await buyer.convertInquiryToOrder("i")).error);
  inquiry.styles[0].quantity = 5;
  assert.ok((await inquiryActions(db,"outsider").convertInquiryToOrder("i")).error);
  inquiry.convertedOrderId = "existing";
  assert.ok((await buyer.convertInquiryToOrder("i")).error);
  assert.equal(attempts,0);
});

test("conversion uses approved style pricing, initializes stages and transfers inquiry ownership atomically", async () => {
  const response = { supplierOrgId: "office", inquiryId: "i", approvedAt: new Date(), approvedByUserId: "head",
    quotedPrice: 15, styleQuotes: [{ styleId: "s", status: "QUOTED", unitPrice: 11 }] };
  const inquiry = { id: "i", buyerUserId: "buyer", targetDeliveryDate: new Date("2030-06-01"), status: "ACCEPTED",
    styles: [{ id: "s", productName: "Polo", targetPrice: 1, quantity: 80 }],
    recipients: [{ id: "r", status: "ACCEPTED", supplierOrgId: "office", assignedUserId: "employee", responses: [response] }] };
  const writes = {};
  const create = key => q => (writes[key] = { ...q.data, id: "o" });
  const tx = {
    inquiryDesk: { findFirst: () => ({ teamId: "north" }) }, orgMembership: { findFirst: () => ({}) },
    order: { create: create("order") }, teamAllocation: { create: create("team") },
    orderLineItem: { createMany: q => { assert.equal(q.data.length, 1); writes.line = q.data[0]; } }, orderBuyerAccess: { upsert() {} },
    inquiry: { update: q => { writes.claim = q.where; } }, inquiryActivityEvent: { create() {} },
    stageTemplate: { findMany: () => [] }, orderStage: { createMany: q => { writes.stages = q.data; } },
    orderTaSchedule: { create: create("schedule") }, sampleRequest: { updateMany: create("sample") },
    costingSheet: { updateMany: create("sheet") },
  };
  const actions = inquiryActions({ inquiry: { findUnique: () => inquiry }, order: { count: () => 0 },
    $transaction: (fn, options) => { assert.equal(options.isolationLevel,"Serializable"); return fn(tx); } });
  const result = await actions.convertInquiryToOrder("i","r");
  assert.equal(result.success, true, result.error);
  assert.equal(writes.line.unitPrice,11);
  assert.equal(writes.line.totalQty,80);
  assert.equal(writes.order.merchandiserUserId,"employee");
  assert.equal(writes.team.teamId,"north");
  assert.equal(writes.claim.convertedOrderId,null);
  assert.equal(writes.stages.at(-1).isFinal,true);
  assert.ok(writes.schedule.executions.create.every(m => m.responsibleUserId === "employee"));
  assert.equal(writes.sample.orderId,"o");
  assert.equal(writes.sheet.linkedOrderId,"o");
});

test("a stale supplier revision cannot be submitted for approval", async () => {
  const row = { supplierOrgId: "office", responses: [{ id: "v2", updatedAt: new Date(), quotedPrice: 12, status: "DRAFT" }] };
  let writes = 0;
  const actions = inquiryActions({ inquiryRecipient: { findUnique: () => row }, $transaction() { writes++; } }, "employee");
  assert.ok((await actions.submitSupplierResponseForApproval({ recipientId: "r", responseId: "v1", revision: "older" })).error);
  assert.equal(writes,0);
});

test("production output requires released gates and an active assignment inside the transaction", async () => {
  let query;
  const tx = { orgMembership: { findFirst: () => ({}) }, orderLineItem: { findFirst: q => { query = q; return null; } } };
  const { logProductionProgress } = isolated("app/actions/progress", {
    "@/lib/operations": { ...operations, operationsReady: () => true }, "@/lib/order-scope": scopes,
    "@/lib/auth-helpers": { getStaffContext: () => ({ ...staff, role: "PRODUCTION_DEPARTMENT", isProductionDepartment: true }) },
    "@/lib/prisma": { prisma: { $transaction: fn => fn(tx) } },
    "@/lib/subscription-gate": { getSubscriptionAccess: () => ({ canAccess: true }) },
    "@/lib/buyer-notifications": {}, "@/lib/activity": {}, "next/cache": {},
  });
  assert.ok((await logProductionProgress({ orderLineItemId: "line", orderStageId: "stage", quantity: 3 })).error);
  assert.equal(query.where.order.floorWork.some.userId, "employee");
  assert.equal(query.where.order.sampleRequests.none.isProductionGate, true);
  assert.equal(query.where.order.sampleRequests.none.organizationId, "office");
});

test("sample gate release requires the responsible leader and no active hold", async () => {
  let writes = 0;
  const sample = { id: "s", orderId: "o", organizationId: "office", isProductionGate: true, status: "APPROVED" };
  const actor = { ...staff, user: { id: "employee" }, ledTeamIds: ["other"] };
  const { releaseSampleToProduction } = isolated("app/actions/sample", {
    "@/lib/operations": operations, "@/lib/order-scope": scopes, "@/lib/auth-helpers": { getOrgContext: () => actor },
    "@/lib/prisma": { prisma: { sampleRequest: { findUnique: () => sample }, teamAllocation: { findFirst: () => ({ teamId: "north" }) },
      $transaction: fn => fn({ sampleRequest: { update: () => { writes++; }, findFirst: () => null } }) } },
    "@/app/actions/audit": { recordAuditEvent() {} }, "next/cache": { revalidatePath() {} },
  });
  assert.ok((await releaseSampleToProduction("s")).error);
  actor.ledTeamIds = ["north"];
  sample.isHold = true;
  assert.ok((await releaseSampleToProduction("s")).error);
  assert.equal(writes,0);
  sample.isHold = false;
  assert.ok((await releaseSampleToProduction("s")).success);
  assert.equal(writes,1);
});

test("both scheduling interfaces restrict milestone updates to visible orders", async () => {
  for (const file of ["ta", "t-and-a"]) {
    let query;
    const actions = isolated("app/actions/" + file, {
      "@/lib/converted-order": conversion, "@/lib/order-scope": scopes,
      "@/lib/auth-helpers": { getOrgContext: () => staff },
      "@/lib/prisma": { prisma: { milestoneExecution: { findUnique: q => { query = q; return null; } } } },
      "@/app/actions/audit": {}, "next/cache": {}, "@prisma/client": {},
    });
    const update = actions.updateMilestoneProgress || actions.logMilestoneProgress;
    assert.ok((await update({ executionId: "m", milestoneId: "m", status: "COMPLETED" })).error);
    assert.deepEqual(query.where.schedule.order, orderScope(staff));
  }
});

test("standalone records require ownership while linked records keep parent scope", () => {
  const ctx = { ...staff, ownershipEnabled: true };
  assert.deepEqual(scopes.recordOwner(ctx, true), { ownership: { create: { userId: staff.userId } } });
  assert.deepEqual(scopes.recordOwner(staff, false), {});
  assert.throws(() => scopes.recordOwner(staff, true));
  assert.deepEqual(scopes.personalRecord(staff), { id: { in: [] } });
  assert.deepEqual(scopes.packingScope({ ...ctx, title: "MARKETING_HEAD" }), { organizationId: "office" });
});

test("transfer verifies office, current authority, successor and previous owner before writing", async () => {
  const events = [];
  const ctx = { ...staff, ownershipEnabled: true, title: "MARKETING_HEAD" };
  let actor = ctx;
  const tx = {
    invoiceRecord: { findFirst: q => {
      assert.deepEqual(q.where, { organizationId: "office", id: "invoice", orderId: null });
      return { ownership: { userId: "prior" } };
    } },
    commercialOwner: { updateMany: q => { events.push(q); return { count: 1 }; } },
    auditLog: { create: q => events.push(q.data) },
  };
  const { transferCommercial } = isolated("app/actions/commercial-ownership", {
    "next/cache": { revalidatePath() {} },
    "@/lib/auth-helpers": { getOrgContext: () => ctx },
    "@/lib/prisma": { prisma: { $transaction: fn => fn(tx) } },
    "@/lib/subscription-gate": { getSubscriptionAccess: () => ({ canAccess: true }) },
    "@/lib/team-store": { staffAuthority: (_, office, id) => id === ctx.userId ? actor : id === "next" ? staff : null },
  });
  const submit = overrides => transferCommercial({}, new Map(Object.entries({
    office: "office", employee: "next", record: "invoice", kind: "invoiceRecordId", previous: "prior", ...overrides,
  })));
  for (const changes of [{ office: "elsewhere" }, { previous: "stale" }, { employee: "inactive" }])
    assert.ok((await submit(changes)).error);
  actor = staff;
  assert.ok((await submit({})).error);
  assert.equal(events.length, 0);
  actor = ctx;
  assert.ok((await submit({})).success);
  assert.deepEqual(events[0].where, { organizationId: "office", invoiceRecordId: "invoice", userId: "prior" });
  assert.equal(events[1].action, "TRANSFER");
});

const metrics = isolated("lib/dashboard-metrics");
const summary = { id: "po", merchandiserUserId: "employee", orderStatus: "ACTIVE",
  createdAt: new Date("2026-01-01"), deadline: new Date("2026-01-10"), lineItems: [{ totalQty: 10 }] };
const partial = { pieces: 4, shippedOn: new Date("2026-01-09") };
test("only dated, fully dispatched orders measure on-time performance", () => {
  const legacy = metrics.fulfillment({ ...summary, orderStatus: "COMPLETED" }, []);
  const open = metrics.fulfillment(summary, [partial]);
  assert.equal(legacy.isCompleted, true);
  assert.equal(open.isCompleted, false);
  assert.equal(metrics.onTimeRate([{ fulfillment: legacy }]), "\u2014");
  const finish = date => metrics.fulfillment(summary, [{ pieces: 6, shippedOn: new Date(date) }, partial]);
  const early = finish("2026-01-10T23:59:00Z");
  const late = finish("2026-01-11");
  assert.equal(late.daysDiff, 1);
  assert.equal(metrics.onTimeRate([early, late, legacy, open].map(fulfillment => ({ fulfillment }))), "50%");
});
test("workload counts each open order once and uses seven UTC calendar days", () => {
  const row = day => ({ ...summary, id: String(day), deadline: new Date(Date.UTC(2026,0,day)),
    fulfillment: metrics.fulfillment(summary, [partial]) });
  assert.deepEqual(metrics.workload([9,10,10,16,17].map(row), new Date("2026-01-10T23:00Z")),
    [{ userId: "employee", active: 4, overdue: 1, due: 2, pieces: 24 }]);
});

test("dashboard renders personal, team and office priorities with distinct approval rights", async () => {
  const { renderToStaticMarkup } = load("react-dom/server");
  const queue = isolated("components/DailyQueue", {
    "@/app/actions/suite-options":{findDashboardOrders:async()=>[]},
    react:load("react"),"react/jsx-runtime": load("react/jsx-runtime"), "next/link":"a","lucide-react":{ArrowUpRight:()=>null}
  },".tsx");
  const { default: WorkOverview } = isolated("app/dashboard/WorkOverview", {
    "@/components/DailyQueue":queue,
    "react/jsx-runtime": load("react/jsx-runtime"), "next/link": "a", "lucide-react": { ArrowUpRight: () => null },
    "@/lib/order-scope": scopes, "@/lib/dashboard-metrics": metrics,
    "@/lib/commercial-scope": { commercialScope: () => ({ quotation: {}, costing: {} }) },
    "@/lib/prisma": { prisma: {
      orgMembership: { findMany: () => [] },
      bOMItem: { findMany:()=>[] },
      inquiryRecipient: { findMany: () => [{ inquiry: { inquiryNumber: "R1" }, inquiryId: "r1",
        assignedUserId: "employee", status: "AWAITING_APPROVAL" }] },
      quotation: { findMany: () => [] }, milestoneExecution: { findMany: () => [] },
      sampleRequest: { findMany: () => [] }, workGrant: { count: () => 1 }, costingSheet: { count: () => 2 },
    } },
  }, ".tsx");
  for (const [role, heading, management, approve] of [
    [{}, "My priorities", false, false],
    [{ ledTeamIds: ["team"] }, "Team priorities", false, false],
    [{ role: "OWNER" }, "Office priorities", true, false],
    [{ title: "MARKETING_HEAD" }, "Office priorities", true, true],
    [{ title: "MANAGING_DIRECTOR" }, "Office priorities", true, true],
  ]) {
    const ctx = { ...staff, teamsEnabled: true, ledTeamIds: [], ...role };
    const html = renderToStaticMarkup(await WorkOverview({ ctx, now: new Date(), groups: [], shipping: false, due:[{id:"due",reference:"D-01",date:"2024-01-01",days:-1}] }));
    assert.ok(html.includes(heading));
    assert.ok(html.includes("priorities") && html.includes("Samples") && html.includes("/dashboard/progress") && html.includes("Sample tracking"));
    assert.ok(html.includes(approve?"/dashboard/inquiries/r1":"/dashboard/orders/due"));
    assert.equal(html.includes("/dashboard/ownership"), management);
    assert.ok(html.includes(approve ? "Review price" : "Waiting for sign-off"));
  }
});

test("email client initializes on demand and records only confirmed acceptance", async () => {
  let clients = 0;
  let response = { error: { message: "private provider detail" } };
  const logs = [];
  const { sendEmail } = isolated("lib/send-email", {
    resend: { Resend: class {
      constructor() { clients++; }
      emails = { send: () => response };
    } },
    "@/lib/prisma": { prisma: { notificationLog: { create: q => logs.push(q.data) } } },
  });
  assert.equal(clients, 0);
  const message = { organizationId: "office", to: "staff@example.invalid", eventType: "test", subject: "Test", html: "" };
  assert.equal((await sendEmail(message)).success, false);
  assert.equal(logs[0].success, false);
  assert.doesNotMatch(logs[0].errorMessage, /private provider detail/);
  response = { data: { id: "accepted" } };
  assert.equal((await sendEmail(message)).success, true);
  assert.equal(logs[1].success, true);
});

const gate = isolated("lib/subscription-gate", {
  "./prisma": {}, "next/cache": { unstable_cache: fn => fn },
});

test("office access checks trial and payment grace dates, including missing or invalid dates", async () => {
  const day = 86400000;
  const access = async (status, values = {}) => (await gate.getSubscriptionAccess("office", {
    organizationId: "office", plan: "PRO", status, ...values,
  })).canAccess;
  assert.equal((await gate.getSubscriptionAccess("office", null)).canAccess, false);
  assert.equal(await access("ACTIVE", { organizationId: "other" }), false);
  assert.equal(await access("ACTIVE"), true);
  assert.equal(await access("CANCELED"), false);
  assert.equal(await access("TRIALING"), false);
  assert.equal(await access("TRIALING", { trialEndsAt: "invalid" }), false);
  assert.equal(await access("TRIALING", { trialEndsAt: new Date(Date.now()-day) }), false);
  assert.equal(await access("TRIALING", { trialEndsAt: new Date(Date.now()+day) }), true);
  assert.equal(await access("PAST_DUE"), false);
  for (const days of [1,2,3,4]) {
    assert.equal(await access("PAST_DUE", { currentPeriodEnd: new Date(Date.now()-days*day) }), days < 3);
  }
});

test("expired owners can reach billing recovery while operational context redirects", async () => {
  let role = "OWNER";
  const { getOfficeMembership, getOrgContext } = isolated("lib/auth-helpers", {
    react: load("react"),
    "./subscription-gate": gate,
    "next/navigation": { redirect: path => { throw Error(path); } },
    "@/lib/team-store": { teamsAvailable: () => false },
    "@/auth": { auth: () => ({ user: { id: "employee", organizationId: "office" } }) },
    "@/lib/prisma": { prisma: {
      organization: { findUnique: () => ({ id: "office", subscription: null }) },
      orgMembership: { findFirst: q => {
        assert.equal(q.where.deletedAt, null);
        assert.equal(q.where.user.deletedAt, null);
        return role ? { role } : null;
      } },
    } },
  });
  assert.equal((await getOfficeMembership()).isOwner, true);
  await assert.rejects(getOrgContext(), /dashboard\/billing/);
  role = "BUYER";
  await assert.rejects(getOfficeMembership(), /Membership/);
  role = null;
  await assert.rejects(getOfficeMembership(), /Membership/);
});

test("checkout and provider portal require the active office owner", async () => {
  const ctx = { ...staff, isOwner: false };
  const billing = isolated("app/actions/billing", {
    "next/navigation": {}, "@/lib/lemonsqueezy": {}, "@lemonsqueezy/lemonsqueezy.js": {},
    "@/lib/auth-helpers": { getOfficeMembership: () => ctx },
  });
  await assert.rejects(billing.createCheckoutSession(), /owner/);
  await assert.rejects(billing.createCustomerPortalSession(), /owner/);
  ctx.isOwner = true;
  await assert.rejects(billing.createCheckoutSession("weekly"), /interval/);
  ctx.organization = { id: "office", subscription: { status: "ACTIVE", lemonSqueezySubscriptionId: "one" } };
  await assert.rejects(billing.createCheckoutSession(), /existing subscription/);
});

test("billing state validates resource type, configured office plan, mode, store and provider status", () => {
  const { billingState } = isolated("lib/billing-events");
  const config = { store: "12", monthly: "34", id: "90", test: false };
  const instant = "2026-04-02T00:00:00.000Z";
  const state = (attributes, type = "subscriptions") => billingState({
    id: "90", type, attributes: { customer_id: 10, store_id: 12, variant_id: 34, test_mode: false,
      status: "active", updated_at: instant, ...attributes },
  }, config);
  assert.equal(state({}).status, "ACTIVE");
  assert.equal(state({ status: "cancelled" }).status, "CANCELED");
  assert.equal(state({ status: "past_due" }).currentPeriodEnd.toISOString(), instant);
  assert.equal(state({ status: "on_trial", trial_ends_at: instant }).trialEndsAt.toISOString(), instant);
  for (const input of [{ status: "unknown" }, { status: "on_trial" }, { store_id: 2 }, { variant_id: 4 }, { test_mode: true }])
    assert.equal(state(input), null);
  assert.equal(state({}, "subscription-invoices"), null);
});

test("office settings trim text and reject out-of-range values before persistence", async () => {
  const writes = [];
  const actions = isolated("app/actions/settings", {
    "@/lib/prisma": { prisma: { organization: { update: q => writes.push(q) } } },
    "@/lib/auth-helpers": { getOrgContextWithRole: () => ({ ...staff, role: "OWNER" }) },
    "@/lib/email-templates": {}, "next/cache": { revalidatePath() {} },
    "@/lib/subscription-gate": { getSubscriptionAccess: () => ({ canAccess: true }) },
  });
  const office = { name: " North ", location: "City", productType: "Woven" };
  for (const name of [" ", "a".repeat(161), "bad\nline", 12])
    assert.ok((await actions.updateOrganization({ ...office, name })).error);
  assert.ok((await actions.updateOrgBankDetails({ invoicePrefix: "x".repeat(50) })).error);
  assert.equal(writes.length, 0);
  assert.ok((await actions.updateOrganization(office)).success);
  assert.equal(writes[0].where.id, "office");
  assert.equal(writes[0].data.name, "North");
});

test("inventory rejects malformed quantities and handles competing stock changes", async () => {
  let role = "OWNER";
  const changes = [];
  const inventory = isolated("app/actions/inventory", {
    "@/lib/auth-helpers": { getOrgContext: () => ({ ...staff, role, isOwner: role === "OWNER" }) },
    "next/cache": { revalidatePath() {} },
    "@/lib/prisma": { prisma: {
      fabricInventoryItem: { create: q => changes.push(q.data) },
      yarnInventoryItem: {
        findUnique: () => ({ organizationId: "office", quantityKg: 15 }),
        updateMany: q => { changes.push(q); return { count: 0 }; },
      },
    } },
  });
  for (const quantityMeters of ["12x", "-1", "NaN", "Infinity"]) {
    const form = new Map(Object.entries({ fabricType: "Knit", quantityMeters, color: null }));
    assert.ok((await inventory.createFabricItem(form)).error);
  }
  for (const adjustment of [-2, Infinity, NaN, 20])
    assert.ok((await inventory.updateYarnQuantity({ itemId: "lot", type: "use", adjustment })).error);
  assert.equal(changes.length, 0);
  const lost = await inventory.updateYarnQuantity({ itemId: "lot", type: "use", adjustment: 4 });
  assert.match(lost.error, /refresh/i);
  assert.deepEqual(changes[0].where, { id: "lot", organizationId: "office", quantityKg: 15 });
  role = "MARKETING_DEPARTMENT";
  await assert.rejects(inventory.getFabricItems(), /Owner/);
});

test("billing webhook refreshes the subscription behind a payment without storing an invoice ID", async () => {
  const signingKey = load("node:crypto").randomBytes(32).toString("hex");
  let signature;
  const writes = [];
  const lookups = [];
  const { POST } = isolated("app/api/webhooks/lemonsqueezy/route", {
    "@/lib/billing-events": isolated("lib/billing-events"),
    "@/lib/subscription-gate": gate,
    "@/lib/lemonsqueezy": { configureLemonSqueezy() {} },
    "@lemonsqueezy/lemonsqueezy.js": { getSubscription: id => {
      lookups.push(id);
      return { data: { data: { id, type: "subscriptions", attributes: {
        status: "active", customer_id: 45, store_id: 12, variant_id: 34, test_mode: true,
        updated_at: "2026-12-01T00:00:00Z",
      } } } };
    } },
    "next/server": { NextResponse: { json: (body, options) => ({ body, status: options?.status ?? 200 }) } },
    "next/headers": { headers: () => ({ get: () => signature }) },
    "next/cache": { revalidateTag() {} },
    "@/lib/prisma": { prisma: { subscription: {
      findUnique: () => ({ id: "local", status: "ACTIVE", lemonSqueezySubscriptionId: "90", updatedAt: "prior" }),
      updateMany: q => { writes.push(q); return { count: 1 }; },
    } } },
  }, ".ts", { LEMONSQUEEZY_WEBHOOK_SECRET: signingKey, LEMONSQUEEZY_STORE_ID: "12",
    LEMONSQUEEZY_PRO_MONTHLY_VARIANT_ID: "34", LEMONSQUEEZY_TEST_MODE: "true" });
  const deliver = async (sub, eventName = "subscription_payment_success") => {
    const body = JSON.stringify({
      meta: { event_name: eventName, custom_data: { organization_id: "office" } },
      data: { id: "700", type: "subscription-invoices", attributes: { subscription_id: sub, customer_id: 45, status: "paid", billing_reason:"renewal", created_at:"2026-12-01T00:00:00Z" } },
    });
    signature = load("node:crypto").createHmac("sha256", signingKey).update(body).digest("hex");
    return POST({ text: () => body });
  };
  assert.ok((await deliver(92)).body.ignored);
  assert.ok((await deliver(90,"order_created")).body.ignored);
  assert.ok((await deliver(90)).body.success);
  assert.deepEqual(lookups, ["90"]);
  assert.equal(writes[0].data.lemonSqueezySubscriptionId, "90");
  assert.equal(writes[0].data.billingInterval, "monthly");
  assert.equal(writes[0].data.currentPeriodStart.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(writes[0].data.currentPeriodEnd.toISOString(), "2026-12-31T00:00:00.000Z");
  assert.deepEqual(writes[0].where, { id: "local", organizationId: "office", updatedAt: "prior" });
});

test("stored yarn percentages give weighted per-kilo costs for body and rib", () => {
  const { yarnRate, ribRate } = isolated("lib/costing-data");
  const yarn = [{ usagePercent: "75", bagRate: 100 }, { usagePercent: 25, bagRate: 200 }];
  assert.equal(yarnRate(JSON.stringify(yarn), 25), 5);
  assert.equal(yarnRate(yarn, 0), 0);
  assert.equal(ribRate({ ribYarnComponents: yarn, bagWeightKg: 25,
    ribKnittingRate: 5, ribKnittingWastage: 0.1, ribDyeingRate: 9,
    ribDyeingWastage: 0.05, ribAOP: 1 }), 22);
});

test("invoice snapshots read legacy lines and current totals", () => {
  const { readInvoice } = isolated("lib/document-types");
  const items = [{ description: "Shirts", totalQty: 50, unitPrice: 3 }];
  assert.deepEqual(readInvoice(items).items, items);
  assert.deepEqual(readInvoice({ items, grandTotal: 150 }).grandTotal, 150);
  assert.equal(readInvoice({ items: "invalid" }).items, undefined);
});

test("workflow JSON retains sample metadata and validates style quantities and prices", () => {
  const { sizes, prices, comments, tasks, points } = isolated("lib/workflow-data");
  assert.deepEqual(sizes({ S: "15", L: 0 }), { S: 15, L: 0 });
  assert.throws(() => sizes({ S: -1 }));
  assert.throws(() => prices([{ unitPrice: "invalid" }]));
  assert.throws(() => comments([{ text: "no visibility" }]));
  assert.deepEqual(tasks(null), []);
  const point = { pointOfMeasure: "Chest", requiredValue: 20, actualValue: 21,
    tolerancePlus: 1, toleranceMinus: 1, uom: "cm", passFail: "PASS", notes: "retain" };
  assert.deepEqual(points([point]), [point]);
});

test("storage adapter sends office document bytes, keys and lifetimes to the expected operations", async () => {
  const calls = [];
  class Storage {
    async send(command) { calls.push(command); }
  }
  const sdk = load("@aws-sdk/client-s3");
  const mocks = {
    "@aws-sdk/client-s3": { ...sdk, S3Client: Storage },
    "@aws-sdk/s3-request-presigner": {
      getSignedUrl: async (_client, command, options) => {
        calls.push(command);
        return "https://storage.example.invalid/" + options.expiresIn;
      },
    },
  };
  const key = "office-a/packing-list.pdf";
  const buffer = Buffer.from("synthetic document");
  const data = { key: "/" + key, buffer, contentType: "application/pdf" };
  const offline = isolated("lib/r2", mocks);
  await assert.rejects(offline.uploadBufferToR2(data));
  assert.equal(await offline.deleteFromR2(key), false);
  assert.equal(calls.length, 0);
  const storage = isolated("lib/r2", mocks, ".ts", {
    R2_ACCOUNT_ID: "synthetic", R2_ACCESS_KEY_ID: "test", R2_SECRET_ACCESS_KEY: "test",
    R2_BUCKET_NAME: "documents", R2_PUBLIC_DOMAIN: "https://files.example.invalid/",
  });
  assert.equal((await storage.uploadBufferToR2(data)).publicUrl, "https://files.example.invalid/" + key);
  assert.equal((await storage.getPresignedUploadUrl(data)).signedUrl, "https://storage.example.invalid/300");
  assert.equal(await storage.getPresignedDownloadUrl({key,expiresIn:90}), "https://storage.example.invalid/90");
  assert.equal(await storage.deleteFromR2(key), true);
  assert.deepEqual(calls.map(c => c.constructor.name),
    ["PutObjectCommand", "PutObjectCommand", "GetObjectCommand", "DeleteObjectCommand"]);
  assert.equal(calls[0].input.Body, buffer);
  assert(calls.every(c => c.input.Key === key && c.input.Bucket === "documents"));
});

test("billing card separates the active office interval from price previews", () => {
  const { jsx } = load("react/jsx-runtime");
  const { renderToStaticMarkup } = load("react-dom/server");
  const now = Date.parse("2027-01-02T00:00:00Z");
  const currentPeriodEnd = new Date("2027-02-02T00:00:00Z");
  const summary = (props) => gate.billingSummary({ status:"ACTIVE", currentPeriodEnd, ...props },
    { monthly:"1", yearly:"2" }, now);
  const render = (plan, preview) => {
    const react = load("react");
    const Card = isolated("app/dashboard/billing/PlanCard", {
      react: preview ? {...react, useState: initial => react.useState(initial === "monthly" ? preview : initial)} : react,
      "react/jsx-runtime": load("react/jsx-runtime"),
      "lucide-react": { CalendarDays:"i", Check:"i", CreditCard:"i" },
      "@/app/actions/billing": { createCustomerPortalSession:async()=>{} },
    }, ".tsx").default;
    return renderToStaticMarkup(jsx(Card, {plan}));
  };
  const monthly = summary({lemonSqueezyVariantId:"1"});
  const html = render(monthly);
  assert.equal(html.match(/<section/g).length,1);
  assert.equal(html.match(/Current plan/g).length,1);
  assert.match(html,/February 2, 2027/);
  assert.match(html,/\$200/);
  const preview = render(monthly,"yearly");
  assert.match(preview,/Billed monthly/);
  assert.match(preview,/\$2,149/);
  assert.doesNotMatch(preview,/Current plan|Subscribe for/);
  const annual = render(summary({lemonSqueezyVariantId:"2"}));
  assert.match(annual,/Billed annually/);
  assert.match(annual,/Current plan/);
  const unknown = render(summary({currentPeriodEnd:null}));
  assert.match(unknown,/renewal date unavailable/);
  assert.doesNotMatch(unknown,/Current plan|<time/);
  assert.equal(summary({currentPeriodEnd:new Date(now-1)}).date,null);
  assert.equal(summary({status:"TRIALING",trialEndsAt:currentPeriodEnd}).dateLabel,"Trial ends");
  assert.equal(summary({status:"PAST_DUE",currentPeriodEnd:new Date(now)}).date,"2027-01-05T00:00:00.000Z");
  assert.equal(summary({status:"CANCELED"}).date,null);
});

test("paid periods run for 30 days or one UTC calendar year from activation or renewal", () => {
  const start = new Date("2028-02-29T18:00:00Z");
  const now = start.getTime() + 1;
  const summary = (extra) => gate.billingSummary({
    status:"ACTIVE", currentPeriodStart:start, billingInterval:"monthly", ...extra,
  }, {monthly:"1", yearly:"2"}, now);
  assert.equal(summary({}).date, "2028-03-30T18:00:00.000Z");
  assert.equal(summary({billingInterval:"yearly"}).date, "2029-02-28T18:00:00.000Z");
  assert.equal(summary({lemonSqueezyVariantId:"2"}).interval, "yearly");
  assert.equal(summary({currentPeriodEnd:new Date("2028-03-29T18:00:00Z")}).date, "2028-03-29T18:00:00.000Z");
  assert.equal(summary({currentPeriodStart:null,updatedAt:start,trialEndsAt:start}).date, null);
  assert.equal(summary({billingInterval:null}).date, null);
  assert.equal(summary({status:"CANCELED"}).date, null);
  assert.equal(start.toISOString(), "2028-02-29T18:00:00.000Z");
});

test("dispatch histogram uses eight UTC weeks and counts split shipments once per record", () => {
  const today = new Date("2027-02-01T00:15:00Z");
  const records = [0,0,6,7,55,56,-1].map(days=>({shippedOn:new Date(today.getTime()-days*86400000),pieces:4}));
  const bins = metrics.dispatchWeeks(records,today);
  assert.deepEqual(bins.map(b=>b.shipments),[1,0,0,0,0,0,1,3]);
  assert.equal(bins[7].pieces,12);
  assert.equal(metrics.dispatchWeeks([],today).length,8);
});

test("dashboard renders upcoming work without a shipment history and groups only the next eight weeks", () => {
  const today = new Date("2027-05-01T00:00:00Z");
  const deadlines = [-1,0,6,7,55,56].map((days,i)=>({
    id:String(i),days,buyer:"Confidential",date:"2027-05-01",remaining:10,reference:"PO"+i,
  }));
  const upcoming = metrics.deadlineWeeks(deadlines,today);
  assert.deepEqual(upcoming.map(w=>w.orders),[2,1,0,0,0,0,0,1]);
  assert.equal(upcoming[0].pieces,20);
  const { jsx }=load("react/jsx-runtime");
  const { renderToStaticMarkup }=load("react-dom/server");
  const Charts=isolated("app/dashboard/DashboardCharts",{
    "react/jsx-runtime":load("react/jsx-runtime"),react:load("react"),
    "next/link":"a","lucide-react":load("lucide-react"),"framer-motion":load("framer-motion"),
  },".tsx").default;
  const props={upcoming,deadlines,shipping:true,active:6,completed:0,onTime:"-",units:60,
    stages:[{name:"Cutting",count:60}],excluded:0};
  const render=rows=>renderToStaticMarkup(jsx(Charts,{...props,weeks:metrics.dispatchWeeks(rows,today)}));
  const html=render([]);
  assert.match(html,/Upcoming deadlines/);
  assert.match(html,/Cutting/);
  assert.match(html,/Due today/);
  assert.match(render([{shippedOn:today,pieces:100}]),/Weekly dispatches/);
});

test("pagination requests one extra invoice within the signed-in commercial scope", async () => {
  const scope = { organizationId:"demo", merchandiserUserId:"person" };
  let args;
  const {getInvoices} = isolated("app/actions/invoices", {
    "@/lib/commercial-scope": { commercialScope: () => ({invoice:scope}) },
    "@/lib/order-scope": {}, "@/lib/auth-helpers": { getOrgContext: () => ({}) },
    "next/cache": {}, "@/lib/activity": {},
    "@/lib/prisma": { prisma: { invoiceRecord: { findMany: q => {
      args=q;
      return Array.from({length:q.take},(_,i)=>({id:i+q.skip}));
    } } } },
  });
  const page=await getInvoices(2);
  assert.equal(args.where,scope);
  assert.equal(args.skip,10);
  assert.equal(args.take,11);
  assert.equal(page.invoices.length,10);
  assert.equal(page.hasNext,true);
  await assert.rejects(getInvoices(-1),/Invalid invoice page/);
});

test("buyer delivery batches history, limits recipients, and reuses provider keys on retry", async () => {
  const people=["one","two","three"].map(name=>({
    buyerEmail:name+"@example.invalid", buyer:{firstName:name}, organizationId:"office",
    order:{organizationId:"office",buyerName:"Test buyer", poNumber:"P-1"}, organization:{name:"Example"},
  }));
  const sent=[];
  let reads=0;
  const {deliverBuyerUpdate}=isolated("lib/deliver-update",{
    "@/lib/prisma": {prisma:{
      orderBuyerAccess:{findMany:q=>{
        assert.equal(q.where.status,"ACCEPTED");
        assert.equal(q.where.orderId,"demo");
        return people;
      }},
      notificationLog:{findMany:q=>{
        reads++;
        assert.equal(q.where.success,true);
        assert.equal(q.where.recipient.in.length,3);
        return [{organizationId:"office", recipient:people[0].buyerEmail}];
      }},
    }},
    "./runtime-store": {opaqueKey:value=>value},
    "@/lib/send-email":{sendEmail:msg=>{sent.push(msg);return {success:true};}},
  });
  const job={orderId:"demo",kind:"PROGRESS_UPDATE",detail:" <Cutting>"};
  await deliverBuyerUpdate(job,"job1");
  assert.equal(reads,1);
  assert.deepEqual(sent.map(m=>m.to),people.slice(1).map(p=>p.buyerEmail));
  assert.ok(sent[0].html.includes("&lt;Cutting&gt;"));
  await deliverBuyerUpdate(job,"job1");
  assert.equal(sent[0].idempotencyKey,sent[2].idempotencyKey);
  assert.notEqual(sent[0].idempotencyKey,sent[1].idempotencyKey);
});

test("document upload retries resolve to one object per user and payload", async () => {
  const objects = new Map();
  let userId = "staff";
  const {POST} = isolated("app/api/upload/route",{
    "@/lib/observability":{log(){}},
    "@/lib/runtime-store":{allowRequest:()=>true},
    "next/server":{NextResponse:Response},
    "@/auth":{auth:()=>({user:{id:userId}})},
    "fs/promises":{},path:load("node:path"),
    "@/lib/r2":{
      isR2Configured:()=>true,
      uploadBufferToR2:({key,buffer})=>{objects.set(key,buffer);return {key};},
      getPresignedDownloadUrl:()=>"https://example.invalid/test",
    },
  });
  async function upload(text) {
    const body=new FormData();
    body.set("file",new File([text],"sample.txt",{type:"text/plain"}));
    const response=await POST(new Request("http://localhost/api/upload",{
      method:"POST",headers:{"Idempotency-Key":"test-file-1"},body,
    }));
    assert.equal(response.status,200);
    return (await response.json()).r2Key;
  }
  const first=await upload("sample");
  assert.ok(first);
  assert.equal(first,await upload("sample"));
  assert.notEqual(first,await upload("revision"));
  userId="another";
  assert.notEqual(first,await upload("sample"));
  assert.equal(objects.size,3);
});

test("server paging bounds offsets and escapes literal search characters",()=>{
  const {pageNumber,windowFor,containsText}=isolated("lib/paging");
  for(const x of ["-3","1.5","1e99","1000001",["3"],undefined])assert.equal(pageNumber(x),1);
  assert.deepEqual(windowFor(pageNumber("6")),{skip:50,take:10});
  assert.equal(containsText("50%_").contains,"50\\%\\_");
});

test("archive pages keep full metrics, hidden deadlines and period/search boundaries",()=>{
  const {archivePage}=isolated("lib/archive",{"./paging":isolated("lib/paging")});
  const orders=Array.from({length:22},(_,i)=>({
    id:i,completedOn:i===21?"2026-01-01":"2026-02-04",displayBuyer:"Buyer",styles:"Hoodie",
    poNumber:"PO-"+i,leadTimeDays:15,totalQty:100,isOnTime:i===0?null:i!==1
  }));
  const page=p=>archivePage(orders,"2026-02-12",p);
  const second=page({archive:"2"});
  assert.equal(second.matched,21);
  assert.equal(second.metrics.totalPcs,2100);
  assert.equal(second.metrics.onTimeRate,"95%");
  assert.equal(second.visibleOrders.length,10);
  assert.equal(page({delivery:"DELAYED"}).matched,1);
  assert.equal(page({archiveQuery:"po-21"}).matched,0);
  assert.equal(page({period:"year",archiveQuery:"po-21"}).visibleOrders[0].id,21);
  assert.equal(page({archive:"100"}).current,3);
});
